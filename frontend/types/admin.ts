export type AdminSection =
  | "overview"
  | "verification"
  | "escrow"
  | "advertisements"
  | "audit";

export interface StatCardData {
  title: string;
  value: string;
  change: string;
  description: string;
  trend: "up" | "down" | "neutral";
}

export interface AdminNavigationItem {
  label: string;
  section: AdminSection;
  description: string;
}
