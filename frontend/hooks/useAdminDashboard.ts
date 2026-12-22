"use client";

import { useState } from "react";
import type { AdminSection } from "@/types/admin";

const sectionDetails: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "Operations Overview",
    subtitle: "Monitor marketplace performance and internal operations.",
  },
  verification: {
    title: "Verification Management",
    subtitle: "Review supplier and transporter verification requests.",
  },
  escrow: {
    title: "Escrow & Dispute Management",
    subtitle: "Review escrow activity and resolve order disputes.",
  },
  advertisements: {
    title: "Advertisement Management",
    subtitle: "Manage marketplace promotional campaigns.",
  },
  audit: {
    title: "Audit Logs",
    subtitle: "Review administrative activities and system records.",
  },
};

export function useAdminDashboard() {
  const [activeSection, setActiveSection] =
    useState<AdminSection>("overview");

  const details = sectionDetails[activeSection];

  return {
    activeSection,
    setActiveSection,
    title: details.title,
    subtitle: details.subtitle,
  };
}
