"use client";

import { Suspense, useEffect } from "react";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppProvider } from "@/components/app-context";
import { AppSidebar } from "@/components/app-sidebar";
import { startTourIfNew } from "@/lib/tour";
import { initCoverManifest } from "@/lib/cover-url";

initCoverManifest();

function TourTrigger() {
  const { setOpenMobile } = useSidebar();

  useEffect(() => {
    startTourIfNew(() => setOpenMobile(true));
  }, [setOpenMobile]);

  return null;
}

function ShellInner({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <TourTrigger />
      <AppSidebar />
      <main id="tour-content" className="flex-1 min-h-screen">{children}</main>
    </SidebarProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AppProvider>
        <ShellInner>{children}</ShellInner>
      </AppProvider>
    </Suspense>
  );
}
