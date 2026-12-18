import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const migration = (name: string) => fileURLToPath(new URL(`../migrations/${name}`, import.meta.url));

/** Just enough of Supabase's platform to run our migrations faithfully. */
const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    raw_user_meta_data jsonb default '{}'::jsonb,
    created_at timestamptz default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  create schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
`;

export interface TestDb {
  db: PGlite;
  /** Run as superuser (like the SQL editor). */
  admin<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  as<T = Record<string, unknown>>(
    who: { role: "anon" } | { role: "authenticated"; uid: string } | { role: "service_role" },
    sql: string,
    params?: unknown[]
  ): Promise<T[]>;
  createUser(email: string, meta?: Record<string, unknown>): Promise<string>;
  setRole(uid: string, role: string): Promise<void>;
}

export async function createTestDb(opts: { beforeHardening?: (db: PGlite) => Promise<void> } = {}): Promise<TestDb> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUBS);
  await db.exec(readFileSync(migration("0001_legacy_baseline.sql"), "utf8"));
  if (opts.beforeHardening) await opts.beforeHardening(db);
  const hardening = readFileSync(migration("0002_secure_platform.sql"), "utf8");
  await db.exec(hardening);
  await db.exec(hardening); // must be idempotent

  const admin = async <T,>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

  const as: TestDb["as"] = async (who, sql, params = []) => {
    // A transaction keeps the role/claims scoped to this one statement.
    return db.transaction(async (tx) => {
      await tx.exec(`set local role ${who.role}`);
      const sub = who.role === "authenticated" ? who.uid : "";
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [sub]);
      return (await tx.query(sql, params)).rows as never;
    });
  };

  const createUser = async (email: string, meta: Record<string, unknown> = {}) => {
    const rows = await admin<{ id: string }>(
      "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
      [email, JSON.stringify(meta)]
    );
    return rows[0].id;
  };

  const setRole = async (uid: string, role: string) => {
    await admin("update public.profiles set role = $2 where id = $1", [uid, role]);
  };

  return { db, admin, as, createUser, setRole };
}
