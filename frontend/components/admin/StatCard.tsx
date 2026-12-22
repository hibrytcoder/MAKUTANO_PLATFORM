import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { StatCardData } from "@/types/admin";

interface StatCardProps {
  data: StatCardData;
  icon: React.ReactNode;
}

export default function StatCard({ data, icon }: StatCardProps) {
  const trendStyles = {
    up: "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400",
    down: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
    neutral: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  };

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
          {icon}
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${trendStyles[data.trend]}`}
        >
          {data.trend === "up" && <ArrowUpRight size={13} />}
          {data.trend === "down" && <ArrowDownRight size={13} />}
          {data.trend === "neutral" && <Minus size={13} />}
          {data.change}
        </span>
      </div>

      <p className="mt-5 text-sm font-medium text-gray-500 dark:text-gray-400">
        {data.title}
      </p>

      <h3 className="mt-1 text-2xl font-black tracking-tight text-gray-900 dark:text-white">
        {data.value}
      </h3>

      <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
        {data.description}
      </p>
    </article>
  );
}
