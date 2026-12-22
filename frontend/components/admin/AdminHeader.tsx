"use client";

import Image from 'next/image';

import { Menu, Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { getAuthUser, type AuthUser } from "@/src/lib/api";
import ThemeToggle from "@/components/admin/ThemeToggle";
import MessageNavButton from "@/components/messages/MessageNavButton";

interface AdminHeaderProps {
  title: string;
  subtitle: string;
  onMenuClick: () => void;
}

export default function AdminHeader({
  title,
  subtitle,
  onMenuClick,
}: AdminHeaderProps) {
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

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur-xl dark:border-gray-800 dark:bg-gray-950/90">
      <div className="flex min-h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="rounded-xl border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
          >
            <Menu size={20} />
          </button>

          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/images/makutano-logo.jpg"
              alt="Makutano logo"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-lg object-contain"
              priority
            />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
                {title}
              </h2>
            <p className="mt-1 hidden truncate text-xs text-gray-500 dark:text-gray-400 sm:block">
              {subtitle}
            </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Search"
            className="hidden h-10 w-10 items-center justify-center rounded-xl text-gray-500 transition hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 sm:flex"
          >
            <Search size={19} />
          </button>

          <ThemeToggle />
          <MessageNavButton />

          <div className="hidden h-9 w-px bg-gray-200 dark:bg-gray-800 sm:block" />

          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-yellow-400/50 bg-yellow-400/10 px-3 py-2">
            <UserRound size={19} className="shrink-0 text-yellow-500" />
            <div className="hidden min-w-0 text-left md:block">
              <p className="max-w-40 truncate text-sm font-bold text-yellow-600 dark:text-yellow-400">
                {authUser?.full_name || "Administrator"}
              </p>
              <p className="text-[10px] text-yellow-600/70 dark:text-yellow-400/70">
                {authUser?.role || "Admin"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}



