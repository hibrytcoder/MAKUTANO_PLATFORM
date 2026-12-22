"use client";

import { useState } from "react";
import { MessageSquare, LoaderCircle } from "lucide-react";
import { apiRequest } from "@/src/lib/api";

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type OrderParticipants = {
  order_id: string;
  order_code: string;
  buyer_id: string;
  supplier_id: string;
  transporter_id?: string | null;
};

type Props = {
  orderId: string;
  participantRole: "buyer" | "supplier" | "transporter";
  label?: string;
};

export default function OrderMessageButton({
  orderId,
  participantRole,
  label = "Message",
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const openConversation = async () => {
    if (loading || !orderId) return;

    setLoading(true);
    setError("");

    try {
      const participantsResponse =
        await apiRequest<ApiEnvelope<OrderParticipants>>(
          `/orders/id/${orderId}/messaging-participants`
        );

      const participants = participantsResponse.data;

      const participantId =
        participantRole === "buyer"
          ? participants.buyer_id
          : participantRole === "supplier"
            ? participants.supplier_id
            : participants.transporter_id;

      if (!participantId) {
        throw new Error(
          participantRole === "transporter"
            ? "No eligible transporter is assigned to this order."
            : "The requested order participant was not found."
        );
      }

      const threadResponse = await apiRequest<
        ApiEnvelope<{ id: string }>
      >("/messages/threads", {
        method: "POST",
        body: {
          participant_id: participantId,
          order_id: participants.order_id,
        },
      });

      const threadId = threadResponse.data?.id;

      if (!threadId) {
        throw new Error("The server did not return a conversation ID.");
      }

      const query = new URLSearchParams({
        thread: threadId,
        order: participants.order_code,
      });

      window.location.assign(`/messages?${query.toString()}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to open this order conversation."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void openConversation()}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20"
      >
        {loading ? (
          <LoaderCircle size={16} className="animate-spin" />
        ) : (
          <MessageSquare size={16} />
        )}
        {loading ? "Opening..." : label}
      </button>

      {error && (
        <p role="alert" className="max-w-64 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
