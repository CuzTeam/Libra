"use client";

import { useEffect } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppProvider, useApp } from "@/components/app-context";
import { AppSidebar } from "@/components/app-sidebar";
import { LoginDialog } from "@/components/login-dialog";
import { startTourIfNew } from "@/lib/tour";

function ShellInner({ children }: { children: React.ReactNode }) {
  const { loginOpen, setLoginOpen, login } = useApp();

  useEffect(() => {
    startTourIfNew();
  }, []);

  return (
    <SidebarProvider>
      <AppSidebar />
      <main id="tour-content" className="flex-1 min-h-screen">{children}</main>
      <LoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={login}
      />
    </SidebarProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <ShellInner>{children}</ShellInner>
    </AppProvider>
  );
}
