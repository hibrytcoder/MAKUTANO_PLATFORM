"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useTheme } from "@teispace/next-themes";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageCircle,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sun,
  Users,
  X,
} from "lucide-react";
import {
  apiRequest,
  getAuthUser,
  type AuthUser,
} from "@/src/lib/api";

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type Participant = {
  id: string;
  full_name: string;
  role: string;
};

type Message = {
  id: string;
  thread_id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  is_read: boolean;
  sent_at: string;
};

type Conversation = {
  id: string;
  other_participant: Participant;
  last_message: Message | null;
  unread_count: number;
  created_at: string;
};

type Recipient = Participant;

const roleLabels: Record<string, string> = {
  buyer: "Buyer",
  supplier: "Supplier",
  transporter: "Transporter",
};

const roleColors: Record<string, string> = {
  buyer: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  supplier: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  transporter: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
};

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatTime(value?: string) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();

  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
  });
}

function formatMessageTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function roleLabel(role: string) {
  return roleLabels[role] ?? role;
}

export default function MessagesModal() {
  const { resolvedTheme, setTheme } = useTheme();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [mounted, setMounted] = useState(false);

  const [threads, setThreads] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [orderContext, setOrderContext] = useState<string | null>(null);

  const [conversationSearch, setConversationSearch] = useState("");
  const [recipientSearch, setRecipientSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [showNewConversation, setShowNewConversation] = useState(false);
  const [draft, setDraft] = useState("");

  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");
  const [recipientError, setRecipientError] = useState("");

  const dark = resolvedTheme === "dark";

  const activeConversation = useMemo(
    () => threads.find((thread) => thread.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();

    return threads.filter((thread) => {
      const participant = thread.other_participant;

      const matchesSearch =
        !query ||
        participant.full_name.toLowerCase().includes(query) ||
        participant.role.toLowerCase().includes(query) ||
        (thread.last_message?.body ?? "").toLowerCase().includes(query);

      const matchesRole =
        roleFilter === "all" || participant.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [threads, conversationSearch, roleFilter]);

  const totalUnread = useMemo(
    () => threads.reduce((total, thread) => total + thread.unread_count, 0),
    [threads]
  );

  const refreshThreads = useCallback(async () => {
    const response = await apiRequest<ApiEnvelope<Conversation[]>>(
      "/messages/threads"
    );

    const result = Array.isArray(response.data) ? response.data : [];

    result.sort((a, b) => {
      const aTime = a.last_message?.sent_at ?? a.created_at;
      const bTime = b.last_message?.sent_at ?? b.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

    setThreads(result);

    return result;
  }, []);

  const refreshMessages = useCallback(async (threadId: string) => {
    const response = await apiRequest<ApiEnvelope<Message[]>>(
      `/messages/thread/${threadId}`
    );

    setMessages(Array.isArray(response.data) ? response.data : []);
  }, []);

  const loadThreads = useCallback(async () => {
    setLoadingThreads(true);
    setError("");

    try {
      const result = await refreshThreads();

      const requestedThread = new URLSearchParams(
        window.location.search
      ).get("thread");

      setActiveThreadId((current) => {
        if (requestedThread && result.some((thread) => thread.id === requestedThread)) {
          return requestedThread;
        }

        if (current && result.some((thread) => thread.id === current)) {
          return current;
        }

        return result[0]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load conversations."
      );
    } finally {
      setLoadingThreads(false);
    }
  }, [refreshThreads]);

  useEffect(() => {
    setCurrentUser(getAuthUser());
    setOrderContext(
      new URLSearchParams(window.location.search).get("order")
    );
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setLoadingThreads(false);
      return;
    }

    void loadThreads();
  }, [currentUser, loadThreads]);

  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoadingMessages(true);

      try {
        const response = await apiRequest<ApiEnvelope<Message[]>>(
          `/messages/thread/${activeThreadId}`
        );

        if (!cancelled) {
          setMessages(Array.isArray(response.data) ? response.data : []);
          void refreshThreads();
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load messages."
          );
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [activeThreadId, refreshThreads]);

  // Refresh conversations and active messages every five seconds.
  useEffect(() => {
    if (!currentUser) return;

    const interval = window.setInterval(() => {
      void refreshThreads();

      if (activeThreadId) {
        void refreshMessages(activeThreadId);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [currentUser, activeThreadId, refreshThreads, refreshMessages]);

  // Search the authenticated messaging-recipient endpoint.
  useEffect(() => {
    if (!showNewConversation || !currentUser) return;

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setLoadingRecipients(true);
      setRecipientError("");

      try {
        const query = recipientSearch.trim();
        const endpoint =
          "/users/messaging-recipients" +
          (query ? `?search=${encodeURIComponent(query)}` : "");

        const response = await apiRequest<ApiEnvelope<Recipient[]>>(endpoint);

        if (!cancelled) {
          setRecipients(Array.isArray(response.data) ? response.data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setRecipientError(
            err instanceof Error
              ? err.message
              : "Unable to load recipients."
          );
        }
      } finally {
        if (!cancelled) setLoadingRecipients(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showNewConversation, recipientSearch, currentUser]);

  const selectConversation = (threadId: string) => {
    setActiveThreadId(threadId);
    setShowNewConversation(false);
    setError("");
  };

  const startConversation = async (recipient: Recipient) => {
    setError("");

    try {
      const response = await apiRequest<ApiEnvelope<{ id: string }>>(
        "/messages/threads",
        {
          method: "POST",
          body: {
            participant_id: recipient.id,
          },
        }
      );

      const threadId = response.data?.id;

      if (!threadId) {
        throw new Error("The server did not return a conversation ID.");
      }

      await refreshThreads();
      setActiveThreadId(threadId);
      setShowNewConversation(false);
      setRecipientSearch("");
      setRecipients([]);
    } catch (err) {
      setRecipientError(
        err instanceof Error
          ? err.message
          : "Unable to start this conversation."
      );
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const body = draft.trim();

    if (!body || !activeThreadId || sending) return;

    setSending(true);
    setError("");

    try {
      await apiRequest<ApiEnvelope<Message>>("/messages", {
        method: "POST",
        body: {
          thread_id: activeThreadId,
          body,
        },
      });

      setDraft("");

      await Promise.all([
        refreshMessages(activeThreadId),
        refreshThreads(),
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send your message."
      );
    } finally {
      setSending(false);
    }
  };

  if (!mounted) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-[#090f1c] dark:text-slate-400">
        <RefreshCw className="h-6 w-6 animate-spin" />
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-700 dark:bg-[#090f1c] dark:text-slate-200">
        <div className="max-w-sm text-center">
          <MessageCircle className="mx-auto mb-4 h-10 w-10 text-blue-800" />
          <h1 className="text-xl font-bold">Sign in to view messages</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Your conversations will appear here after you sign in.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-0 text-slate-900 dark:bg-[#090f1c] 
    bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20
    dark:text-slate-100 md:p-5 lg:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150 
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />

      <section className="mx-auto flex min-h-screen max-w-[1600px] flex-col overflow-hidden bg-white shadow-sm dark:bg-[#101a2a] md:min-h-[calc(100vh-40px)] md:rounded-2xl md:border md:border-slate-200 dark:md:border-slate-800 lg:min-h-[calc(100vh-56px)]">

        {/* Header */}
        <header className="flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 dark:border-slate-800 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
              <MessageCircle size={22} />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight md:text-xl">
                Messages
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {orderContext
                  ? `Order ${orderContext} · Makutano communication`
                  : "Makutano communication"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden text-right sm:block">
              <p className="max-w-[180px] truncate text-sm font-semibold">
                {currentUser.full_name}
              </p>
              <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                {roleLabel(currentUser.role)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setTheme(dark ? "light" : "dark")}
              aria-label="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[370px_minmax(0,1fr)]">

          {/* Conversation sidebar */}
          <aside
            className={`min-h-0 flex-col border-r border-slate-200 dark:border-slate-800 ${
              activeThreadId ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">Conversations</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {threads.length} conversations
                    {totalUnread > 0 ? ` · ${totalUnread} unread` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowNewConversation(true);
                    setRecipientSearch("");
                    setRecipientError("");
                  }}
                  className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Plus size={17} />
                  <span>New chat</span>
                </button>
              </div>

              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={conversationSearch}
                  onChange={(event) =>
                    setConversationSearch(event.target.value)
                  }
                  placeholder="Search conversations..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-[#0c1524] dark:text-white"
                />
              </div>

              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {[
                  ["all", "All"],
                  ["buyer", "Buyers"],
                  ["supplier", "Suppliers"],
                  ["transporter", "Transporters"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRoleFilter(value)}
                    className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      roleFilter === value
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loadingThreads ? (
                <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
                  <RefreshCw size={16} className="animate-spin" />
                  Loading conversations...
                </div>
              ) : error && threads.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-sm text-red-500">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadThreads()}
                    className="mt-3 text-sm font-semibold text-blue-600"
                  >
                    Try again
                  </button>
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                    <MessageCircle size={25} />
                  </div>
                  <p className="mt-4 text-sm font-semibold">
                    No conversations found
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Start a conversation with someone on Makutano.
                  </p>
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const participant = thread.other_participant;
                  const selected = activeThreadId === thread.id;

                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => selectConversation(thread.id)}
                      className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-4 text-left transition dark:border-slate-800/70 ${
                        selected
                          ? "bg-blue-50 dark:bg-blue-500/10"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white">
                        {initials(participant.full_name)}
                        {thread.unread_count > 0 && (
                          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#101a2a]">
                            {thread.unread_count > 9
                              ? "9+"
                              : thread.unread_count}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {participant.full_name}
                          </p>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {formatTime(
                              thread.last_message?.sent_at ?? thread.created_at
                            )}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              thread.unread_count > 0
                                ? "font-semibold text-slate-800 dark:text-slate-200"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {thread.last_message?.body ??
                              "Start your conversation"}
                          </p>
                        </div>

                        <span
                          className={`mt-2 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            roleColors[participant.role] ??
                            "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {roleLabel(participant.role)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main chat */}
          <section
            className={`min-h-0 min-w-0 flex-col ${
              activeThreadId ? "flex" : "hidden md:flex"
            }`}
          >
            {showNewConversation ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-800 md:px-6">
                  <div>
                    <h2 className="font-bold">New conversation</h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Choose a Makutano user to message.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNewConversation(false)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close new conversation"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="p-4 md:p-6">
                  <div className="relative">
                    <Search
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      autoFocus
                      value={recipientSearch}
                      onChange={(event) =>
                        setRecipientSearch(event.target.value)
                      }
                      placeholder="Search people by name..."
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-[#0c1524]"
                    />
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 md:px-6">
                  {loadingRecipients ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                      <RefreshCw size={16} className="animate-spin" />
                      Finding people...
                    </div>
                  ) : recipientError ? (
                    <p className="py-8 text-center text-sm text-red-500">
                      {recipientError}
                    </p>
                  ) : recipients.length === 0 ? (
                    <div className="py-12 text-center">
                      <Users className="mx-auto h-9 w-9 text-slate-400" />
                      <p className="mt-3 text-sm font-semibold">
                        No eligible users found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try another name or check back later.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {recipients.map((recipient) => (
                        <button
                          key={recipient.id}
                          type="button"
                          onClick={() => void startConversation(recipient)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-sm font-bold text-white">
                            {initials(recipient.full_name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {recipient.full_name}
                            </p>
                            <span
                              className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                roleColors[recipient.role] ??
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {roleLabel(recipient.role)}
                            </span>
                          </div>

                          <MessageCircle
                            size={18}
                            className="text-blue-600"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : activeConversation ? (
              <>
                {/* Chat header */}
                <div className="flex min-h-[76px] items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 md:px-6">
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(null)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={20} />
                  </button>

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white">
                    {initials(
                      activeConversation.other_participant.full_name
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-bold md:text-base">
                      {activeConversation.other_participant.full_name}
                    </h2>
                    <div className="mt-1 flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          roleColors[
                            activeConversation.other_participant.role
                          ] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {roleLabel(
                          activeConversation.other_participant.role
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Makutano user
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      void refreshThreads();
                      void refreshMessages(activeThreadId!);
                    }}
                    className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Refresh conversation"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>

                {/* Messages */}
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-50/70 px-4 py-5 dark:bg-[#0b1422] md:px-7">
                  {loadingMessages && messages.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500">
                      <RefreshCw size={16} className="animate-spin" />
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-blue-500 shadow-sm dark:bg-[#152238]">
                        <MessageCircle size={29} className="text-blue-800"/>
                      </div>
                      <h3 className="mt-4 text-sm font-bold">
                        Start the conversation
                      </h3>
                      <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                        Send a message to{" "}
                        {activeConversation.other_participant.full_name}.
                      </p>
                    </div>
                  ) : (
                    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                      {messages.map((message) => {
                        const ownMessage =
                          message.sender_id === currentUser.id;

                        return (
                          <div
                            key={message.id}
                            className={`flex ${
                              ownMessage ? "justify-end" : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm md:max-w-[72%] ${
                                ownMessage
                                  ? "rounded-br-md bg-blue-600 text-white"
                                  : "rounded-bl-md border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#172438] dark:text-slate-100"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words text-sm leading-6">
                                {message.body}
                              </p>

                              <div
                                className={`mt-2 flex items-center justify-end gap-1.5 text-[10px] ${
                                  ownMessage
                                    ? "text-blue-100"
                                    : "text-slate-400"
                                }`}
                              >
                                <span>
                                  {formatMessageTime(message.sent_at)}
                                </span>

                                {ownMessage &&
                                  (message.is_read ? (
                                    <CheckCheck size={14} />
                                  ) : (
                                    <Check size={14} />
                                  ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {error && (
                  <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                    {error}
                  </div>
                )}

                {/* Composer */}
                <form
                  onSubmit={sendMessage}
                  className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#101a2a] md:p-5"
                >
                  <div className="mx-auto flex max-w-4xl items-end gap-3">
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      rows={1}
                      maxLength={5000}
                      placeholder="Write your message..."
                      className="max-h-36 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-[#0b1422] dark:text-white"
                    />

                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Send message"
                    >
                      {sending ? (
                        <RefreshCw size={19} className="animate-spin" />
                      ) : (
                        <Send size={19} />
                      )}
                    </button>
                  </div>

                  <p className="mx-auto mt-2 max-w-4xl text-[10px] text-slate-400">
                    Enter to send · Shift + Enter for a new line
                  </p>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                  <MessageCircle size={36} />
                </div>

                <h2 className="mt-6 text-xl font-bold">
                  Your messages, in one place
                </h2>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Communicate directly with buyers, suppliers and transporters
                  through Makutano.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setShowNewConversation(true);
                    setRecipientSearch("");
                  }}
                  className="mt-6 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Plus size={18} />
                  Start a conversation
                </button>
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}



