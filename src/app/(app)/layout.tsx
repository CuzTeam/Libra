import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";

/** Main application shell (sidebar + content). The `/login` page lives outside
 *  this route group so it renders standalone. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
