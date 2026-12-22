import { Activity, ShieldCheck, Wallet, UserCheck } from "lucide-react";

const logs = [
  {
    id: 1,
    action: "Supplier verification reviewed",
    actor: "Admin Operations",
    time: "Today, 10:42 AM",
    category: "Verification",
    icon: UserCheck,
  },
  {
    id: 2,
    action: "Escrow transaction reviewed",
    actor: "Finance Operations",
    time: "Today, 09:18 AM",
    category: "Finance",
    icon: Wallet,
  },
  {
    id: 3,
    action: "Transporter account approved",
    actor: "Admin Operations",
    time: "Yesterday, 04:30 PM",
    category: "Verification",
    icon: ShieldCheck,
  },
  {
    id: 4,
    action: "Advertisement campaign updated",
    actor: "Marketing Operations",
    time: "Yesterday, 01:15 PM",
    category: "Marketing",
    icon: Activity,
  },
];

export default function AuditLogs() {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="border-b border-gray-100 p-5 dark:border-gray-800">
        <h3 className="font-bold text-gray-900 dark:text-white">
          System Audit Trail
        </h3>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Administrative activity records
        </p>
      </div>

      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {logs.map((log) => {
          const Icon = log.icon;

          return (
            <div key={log.id} className="flex items-center gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                <Icon size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {log.action}
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {log.actor} · {log.category}
                </p>
              </div>

              <time className="shrink-0 text-right text-[11px] text-gray-400">
                {log.time}
              </time>
            </div>
          );
        })}
      </div>

      <p className="border-t border-gray-100 p-4 text-xs text-gray-400 dark:border-gray-800">
        Sample records for the frontend demonstration. Production audit logs
        should be generated and stored by the backend.
      </p>
    </section>
  );
}
