"use client";

import { Suspense, useEffect } from "react";
import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppProvider } from "@/components/app-context";
import { AppSidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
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

/**
 * Hard shell. Topbar and Sidebar stay outside the page; every route renders
 * only inside the content slot.
 */
function LayoutFrame({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <TourTrigger />
      <AppSidebar />
      <SidebarInset className="min-h-0 overflow-hidden">
        <Topbar />
        <div id="tour-content" className="scrollbar-none flex min-h-0 flex-1 flex-col overflow-y-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AppProvider>
        <LayoutFrame>{children}</LayoutFrame>
      </AppProvider>
    </Suspense>
  );
}
