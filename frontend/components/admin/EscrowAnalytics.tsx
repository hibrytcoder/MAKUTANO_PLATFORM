const monthlyData = [
  { month: "Jan", value: 42 },
  { month: "Feb", value: 58 },
  { month: "Mar", value: 49 },
  { month: "Apr", value: 72 },
  { month: "May", value: 64 },
  { month: "Jun", value: 86 },
  { month: "Jul", value: 76 },
  { month: "Aug", value: 94 },
  { month: "Sep", value: 68 },
  { month: "Oct", value: 82 },
  { month: "Nov", value: 90 },
  { month: "Dec", value: 100 },
];

export default function EscrowAnalytics() {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-gray-900 dark:text-white">
            Escrow & Revenue Analytics
          </h3>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Monthly transaction activity overview
          </p>
        </div>

        <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-400">
          This year
        </span>
      </div>

      <div className="mt-8 flex h-56 items-end gap-2 sm:gap-3">
        {monthlyData.map((item) => (
          <div key={item.month} className="flex h-full flex-1 flex-col justify-end">
            <div
              className="w-full rounded-t-md bg-blue-500 transition-all hover:bg-blue-600"
              style={{ height: `${item.value}%` }}
              title={`${item.month}: ${item.value}%`}
            />
            <span className="mt-3 text-center text-[10px] text-gray-400">
              {item.month}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-6 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Total transaction volume
          </p>
          <p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">
            TZS 284.5M
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Platform revenue
          </p>
          <p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">
            TZS 18.6M
          </p>
        </div>
      </div>
    </section>
  );
}
