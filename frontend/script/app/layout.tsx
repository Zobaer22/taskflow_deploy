
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

export const metadata = {
  title: "Omnixa Task Management",
  description:
    "Organize teams, assign tasks, and track work progress.",
};

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
