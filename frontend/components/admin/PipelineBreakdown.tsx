const pipeline = [
  { label: "Orders awaiting payment", value: 34, color: "bg-blue-500" },
  { label: "Payment confirmed", value: 68, color: "bg-indigo-500" },
  { label: "In fulfilment", value: 52, color: "bg-amber-500" },
  { label: "Awaiting confirmation", value: 27, color: "bg-purple-500" },
  { label: "Completed orders", value: 89, color: "bg-green-500" },
];

export default function PipelineBreakdown() {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <h3 className="font-bold text-gray-900 dark:text-white">
        Order Pipeline
      </h3>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Current distribution of marketplace orders
      </p>

      <div className="mt-7 space-y-5">
        {pipeline.map((item) => (
          <div key={item.label}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                {item.label}
              </span>
              <span className="text-xs font-bold text-gray-900 dark:text-white">
                {item.value}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <div
                className={`h-full rounded-full ${item.color}`}
                style={{ width: `${item.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
