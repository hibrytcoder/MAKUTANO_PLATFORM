"use client";

import { CheckCircle2, AlertCircle, X } from "lucide-react";

interface AdminToastProps {
  message: string;
  type?: "success" | "error";
  visible: boolean;
  onClose: () => void;
}

export default function AdminToast({
  message,
  type = "success",
  visible,
  onClose,
}: AdminToastProps) {
  if (!visible) return null;

  const isSuccess = type === "success";
  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div
      role="status"
      className="fixed bottom-5 right-5 z-[120] flex max-w-sm items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xl dark:border-gray-700 dark:bg-gray-900"
    >
      <Icon
        size={21}
        className={isSuccess ? "text-green-500" : "text-red-500"}
      />

      <p className="flex-1 text-sm font-medium text-gray-800 dark:text-gray-200">
        {message}
      </p>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close notification"
        className="text-gray-400 hover:text-gray-700 dark:hover:text-white"
      >
        <X size={17} />
      </button>
    </div>
  );
}
