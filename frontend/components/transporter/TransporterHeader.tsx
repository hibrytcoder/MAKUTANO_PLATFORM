"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MessageNavButton from "@/components/messages/MessageNavButton";
import {
  Bell,
  ClipboardList,
  PackageCheck,
  ReceiptText,
  Truck,
  UserRound,
  LogIn,
  LogOut,
} from "lucide-react";
import {
  AuthUser,
  getAuthUser,
  clearAuth,
} from "../../src/lib/api";

export type TransporterSection =
  | "requests"
  | "accepted"
  | "invoices"
  | "listings";

type TransporterHeaderProps = {
  activeSection: TransporterSection;
  pendingCount: number;
  onSectionChange: (section: TransporterSection) => void;
};

export function TransporterHeader({
  activeSection,
  pendingCount,
  onSectionChange,
}: TransporterHeaderProps) {
  const router = useRouter();

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setAuthUser(getAuthUser());

    const syncAuth = () => setAuthUser(getAuthUser());

    window.addEventListener("auth-change", syncAuth);
    window.addEventListener("storage", syncAuth);

    return () => {
      window.removeEventListener("auth-change", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  const navigation = [
    {
      id: "requests" as const,
      label: "Incoming requests",
      icon: ClipboardList,
    },
    {
      id: "accepted" as const,
      label: "Accepted assignments",
      icon: PackageCheck,
    },
    {
      id: "invoices" as const,
      label: "Invoices",
      icon: ReceiptText,
    },
    {
      id: "listings" as const,
      label: "My services",
      icon: ClipboardList,
    },
  ];

  function handleLogin() {
    router.push("/Login");
  }

  function handleLogout() {
    clearAuth();
    setAuthUser(null);
    router.replace("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-2.5 text-white">
            <Truck size={23} />
          </div>

          <div>
            <p className="text-lg font-bold tracking-tight text-slate-900">
              makutano
            </p>
            <p className="text-xs font-medium text-slate-500">
              Transporter Portal
            </p>
          </div>
        </div>

        <nav className="order-3 flex w-full items-center gap-2 overflow-x-auto sm:order-2 sm:w-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSectionChange(item.id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon size={17} />
                {item.label}

                {item.id === "requests" && pendingCount > 0 && (
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                    {pendingCount > 99 ? "99+" : pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-3 sm:order-3">
          <MessageNavButton />

          {authUser ? (
            <>


              <button
                type="button"
                onClick={handleLogout}
                className="flex shrink-0 items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Logout</span>
              </button>

              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-yellow-400/50 bg-yellow-400/10 px-3 py-2">
                <UserRound size={19} className="shrink-0 text-yellow-500" />
                <span className="max-w-36 truncate text-sm font-bold text-yellow-600 dark:text-yellow-400 sm:max-w-48">
                  {authUser.full_name}
                </span>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={handleLogin}
              className="flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <LogIn size={17} />
              Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
}


