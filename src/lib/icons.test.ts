import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_NAMES, iconFontHref } from "./icons";

/** Every icon name the source passes to <Icon>, EmptyState, CategoryChip or an `icon:` field. */
function iconsUsedInSource(): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f) && !f.includes(".test.")) scan(p, readFileSync(p, "utf8"));
    }
  };
  const scan = (file: string, src: string) => {
    const exprs = [
      ...[...src.matchAll(/<Icon\b[^>]*?\bname=(\{[^}]*\}|"[^"]*")/g)].map((m) => m[1]),
      ...[...src.matchAll(/\bicon\s*(?::|=)\s*(\{[^}\n]*\}|"[^"]*"|[^,\n}]*)/g)].map((m) => m[1]),
    ];
    // Skip comparands in ternaries (`kind === "resale" ? …`): only branch values are icons.
    for (const e of exprs) for (const [, name] of e.matchAll(/"([a-z][a-z0-9_]*)"(?!\s*\?)/g)) found.set(name, file);
  };
  walk(join(process.cwd(), "src"));
  return found;
}

describe("icon font subset", () => {
  it("includes every icon the app renders (a missing one shows as raw text)", () => {
    const used = iconsUsedInSource();
    const missing = [...used.keys()].filter((n) => !ICON_NAMES.includes(n));
    expect(missing, `add to ICON_NAMES: ${missing.map((m) => `${m} (${used.get(m)})`).join(", ")}`).toEqual([]);
  });

  it("actually finds icons (guards the scanner itself)", () => {
    const used = iconsUsedInSource();
    expect(used.size).toBeGreaterThan(40);
    for (const n of ["visibility", "sync_alt", "check_circle", "mobile"]) expect(used.has(n)).toBe(true);
    for (const n of ["resale", "ok", "denied"]) expect(used.has(n)).toBe(false);
  });

  it("is sorted and unique, as the Google Fonts icon_names parameter requires", () => {
    expect([...ICON_NAMES]).toEqual([...new Set(ICON_NAMES)].sort());
  });

  it("never uses names that don't exist in Material Symbols", () => {
    expect(ICON_NAMES).not.toContain("smartphone");
  });

  it("requests only the listed glyphs with a fixed optical size", () => {
    const url = new URL(iconFontHref());
    expect(url.origin).toBe("https://fonts.googleapis.com");
    expect(url.searchParams.get("icon_names")).toBe(ICON_NAMES.join(","));
    expect(url.searchParams.get("family")).toBe("Material Symbols Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0");
    expect(url.searchParams.get("display")).toBe("block");
  });
});
