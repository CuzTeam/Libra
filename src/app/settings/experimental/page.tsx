"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-context";
import { experimentalFeatures } from "@/components/experimental/registry";
import { ExperimentalShell } from "@/components/experimental/shell";
import { Skeleton } from "@/components/ui/skeleton";

export default function ExperimentalPage() {
  const { loggedIn, authReady } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!authReady || loggedIn) return;
    router.replace("/login?redirect=%2Fsettings%2Fexperimental");
  }, [authReady, loggedIn, router]);

  if (!authReady || !loggedIn) {
    return (
      <div className="p-6">
        <Skeleton className="h-8 w-40" />
      </div>
    );
  }

  return <ExperimentalShell features={experimentalFeatures} />;
}
