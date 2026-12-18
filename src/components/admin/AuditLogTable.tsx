"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { cardClass, inputClass } from "@/lib/ui";

export interface AuditLog {
  id: string;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

const fmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" });

function tone(action: string) {
  if (action.startsWith("DELETE") || action.includes("DECLINED")) return "bg-error-container text-on-error-container";
  if (action.startsWith("CREATE") || action.includes("PUBLISH") || action.includes("APPROVED")) return "bg-primary-container text-on-primary-fixed";
  return "bg-secondary-container text-on-secondary-container";
}

export function AuditLogTable({ logs }: { logs: AuditLog[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<AuditLog | null>(null);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? logs.filter((l) => `${l.admin_email} ${l.action} ${l.target_id ?? ""}`.toLowerCase().includes(s)) : logs;
  }, [logs, q]);

  if (logs.length === 0) return <EmptyState icon="history" title="No activity yet" />;

  return (
    <div className="space-y-4">
      <label htmlFor="log-search" className="sr-only">
        Filter audit log
      </label>
      <input id="log-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by person, action or target" className={inputClass} />
      <div className={`${cardClass} overflow-x-auto`}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Audit log entries, newest first</caption>
          <thead className="border-b border-outline-variant/60 text-on-surface-variant">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">When</th>
              <th scope="col" className="px-4 py-3 font-semibold">Who</th>
              <th scope="col" className="px-4 py-3 font-semibold">Action</th>
              <th scope="col" className="px-4 py-3 font-semibold">Target</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/60">
            {shown.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-4 py-3 text-on-surface-variant">{fmt.format(new Date(l.created_at))}</td>
                <td className="max-w-48 truncate px-4 py-3">{l.admin_email}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${tone(l.action)}`}>{l.action}</span>
                </td>
                <td className="max-w-56 truncate px-4 py-3 font-mono text-xs">
                  {l.target_type}
                  {l.target_id ? ` · ${l.target_id}` : ""}
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => setOpen(l)} className="min-h-11 px-2 font-semibold text-primary">
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!open} title={open?.action ?? ""} description={open ? `${open.admin_email} · ${fmt.format(new Date(open.created_at))}` : undefined} onClose={() => setOpen(null)} size="md">
        {open && (
          <pre className="max-h-[50vh] overflow-auto rounded-2xl bg-surface-container-low p-4 text-xs">
            {JSON.stringify({ target: `${open.target_type}:${open.target_id}`, ip: open.ip_address, details: open.details }, null, 2)}
          </pre>
        )}
      </Dialog>
    </div>
  );
}
