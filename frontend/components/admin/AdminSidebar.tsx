"use client";

import Image from 'next/image';

import {
  LayoutDashboard,
  ShieldCheck,
  Wallet,
  Megaphone,
  ClipboardList,
  X,
} from "lucide-react";

import type { AdminSection } from "@/types/admin";

interface AdminSidebarProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  open: boolean;
  onClose: () => void;
}

const navigation = [
  {
    label: "Overview",
    section: "overview",
    icon: LayoutDashboard,
    description: "Operations summary",
  },
  {
    label: "Verifications",
    section: "verification",
    icon: ShieldCheck,
    description: "Supplier and transporter approvals",
  },
  {
    label: "Escrow & Disputes",
    section: "escrow",
    icon: Wallet,
    description: "Payments and dispute handling",
  },
  {
    label: "Advertisements",
    section: "advertisements",
    icon: Megaphone,
    description: "Campaign management",
  },
  {
    label: "Audit Logs",
    section: "audit",
    icon: ClipboardList,
    description: "Internal activity records",
  },
] as const;

export default function AdminSidebar({
  activeSection,
  onSectionChange,
  open,
  onClose,
}: AdminSidebarProps) {
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-gray-200 bg-white transition-transform duration-300 dark:border-gray-800 dark:bg-gray-950 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-gray-200 px-6 dark:border-gray-800">
          <div>
            <div className="flex items-center gap-2">
              <Image
                src="/images/makutano-logo.jpg"
                alt="Makutano logo"
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
              />
              <h1 className="text-xl font-black tracking-tight text-gray-900 dark:text-white">
                MAKUTANO<span className="text-blue-600">.</span>
              </h1>
            </div>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-400">
              Operations Center
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 lg:hidden"
          >
            <X size={19} />
          </button>
        </div>

        <div className="px-5 pb-3 pt-7">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
            Main workspace
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.section;

            return (
              <button
                key={item.section}
                type="button"
                onClick={() => {
                  onSectionChange(item.section);
                  onClose();
                }}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                  active
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-900"
                }`}
              >
                <Icon size={19} />

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {item.label}
                  </span>
                  <span
                    className={`mt-0.5 block truncate text-[10px] ${
                      active
                        ? "text-blue-100"
                        : "text-gray-400 dark:text-gray-500"
                    }`}
                  >
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-gray-200 p-4 dark:border-gray-800">
          <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-900">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Operations active
              </span>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-gray-500 dark:text-gray-500">
              Internal administration workspace for MAKUTANO.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}


