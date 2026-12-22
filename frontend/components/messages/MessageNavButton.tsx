"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { apiRequest, getAuthUser } from "@/src/lib/api";

type ConversationSummary = {
  unread_count?: number;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export default function MessageNavButton() {
  const [mounted, setMounted] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    const syncAuth = () => {
      const user = getAuthUser();
      setAuthenticated(Boolean(user));

      if (!user) {
        setUnreadCount(0);
      }
    };

    const refreshUnread = async () => {
      if (!getAuthUser()) {
        if (active) setUnreadCount(0);
        return;
      }

      try {
        const response =
          await apiRequest<ApiEnvelope<ConversationSummary[]>>(
            "/messages/threads"
          );

        if (!active) return;

        const total = (response.data ?? []).reduce(
          (sum, conversation) =>
            sum + Math.max(0, Number(conversation.unread_count) || 0),
          0
        );

        setUnreadCount(total);
      } catch {
        // Keep the header usable if messaging is temporarily unavailable.
      }
    };

    syncAuth();
    setMounted(true);

    window.addEventListener("auth-change", syncAuth);
    window.addEventListener("storage", syncAuth);

    void refreshUnread();

    const interval = window.setInterval(() => {
      void refreshUnread();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("auth-change", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  if (!mounted || !authenticated) return null;

  return (
    <Link
      href="/messages"
      aria-label={
        unreadCount > 0
          ? `${unreadCount} unread messages. Open messages`
          : "Open messages"
      }
      title="Messages"
      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/60 bg-blue-500/10 text-blue-600 shadow-sm shadow-blue-500/10 transition hover:border-blue-500 hover:bg-blue-500/20 hover:text-blue-700 dark:border-blue-400/50 dark:bg-blue-400/10 dark:text-blue-400 dark:hover:border-blue-400 dark:hover:bg-blue-400/20 dark:hover:text-blue-300"
    >
      <MessageCircle size={20} />

      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-950">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}

