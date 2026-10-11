"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import type { ExperimentalFeature } from "@/components/experimental/feature";

/**
 * Inner lab chrome. The app shell stays outside; this sidebar only switches
 * experimental features inside the content slot.
 */
export function ExperimentalShell({ features }: { features: ExperimentalFeature[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("feature");
  const active = features.find((feature) => feature.id === requested) ?? features[0];

  function select(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("feature", id);
    router.replace(`/settings/experimental?${params.toString()}`);
  }

  if (!active) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
        暂无实验功能
      </div>
    );
  }

  const Panel = active.Panel;

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="shrink-0 border-b md:w-52 md:border-r md:border-b-0">
        <p className="px-4 pt-4 text-xs font-medium text-muted-foreground">实验室</p>
        <nav className="flex gap-1 overflow-x-auto p-2 md:flex-col">
          {features.map((feature) => {
            const selected = feature.id === active.id;
            return (
              <button
                key={feature.id}
                type="button"
                onClick={() => select(feature.id)}
                className={cn(
                  "rounded-md px-3 py-2 text-left text-sm whitespace-nowrap hover:bg-muted",
                  selected && "bg-muted font-medium"
                )}
                aria-current={selected ? "page" : undefined}
              >
                {feature.label}
              </button>
            );
          })}
        </nav>
      </aside>
      <section className="min-w-0 flex-1 p-4 md:p-6">
        <Panel />
      </section>
    </div>
  );
}
