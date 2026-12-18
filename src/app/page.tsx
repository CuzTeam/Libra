"use client";

import { useState, useEffect, useRef } from "react";
import { useApp } from "@/components/app-context";
import { BookCard } from "@/components/book-card";
import { BookCardSkeleton } from "@/components/book-card-skeleton";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { useDelayedFlag } from "@/hooks/use-delayed-flag";
import { cn } from "@/lib/utils";
import { CloudOffIcon, LibraryBigIcon } from "lucide-react";

const PAGE_SIZE = 36;
const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4";

export default function Home() {
  const { stage, subject, grade, publisher, books, loading, settling, booksError, retryBooks, selectCatalog } = useApp();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const filtered = books.filter((b) => {
    if (publisher && b.publisher !== publisher) return false;
    return true;
  });

  const pending = loading || settling;
  const firstLoad = books.length === 0;
  // A loader drawn for a wait under 300ms is a flicker; once drawn it stays.
  const showSkeleton = useDelayedFlag(firstLoad && pending, 300, 500);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [stage, subject, grade, publisher]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => {
            const next = prev + PAGE_SIZE;
            return next >= filtered.length ? filtered.length : next;
          });
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [filtered.length, visibleCount]);

  const visible = filtered.slice(0, visibleCount);
  const crumbs = [stage, subject, grade, publisher].filter(Boolean);

  return (
    <div className="px-4 pt-3 pb-4">
      <p className="mb-2 min-h-5 text-sm text-muted-foreground">{crumbs.join(" · ")}</p>

      {showSkeleton ? (
        <div className="relative overflow-hidden" aria-busy="true" aria-label="正在加载教材">
          <span className="skeleton-band" aria-hidden />
          <div className={GRID}>
            {Array.from({ length: 12 }).map((_, i) => (
              <BookCardSkeleton key={i} />
            ))}
          </div>
        </div>
      ) : booksError ? (
        <StatePanel
          className="mx-auto max-w-xl"
          icon={CloudOffIcon}
          title="教材列表没有加载出来"
          description="网络或上游平台暂时不可用，已经记录的筛选还在。"
          action={<Button onClick={retryBooks}>重试</Button>}
        />
      ) : !pending && filtered.length === 0 ? (
        <StatePanel
          className="mx-auto max-w-xl"
          icon={LibraryBigIcon}
          title="这个筛选下还没有教材"
          description="换一个年级或出版社，或者回到全部教材。"
          action={
            <Button variant="outline" onClick={() => selectCatalog()}>
              查看全部教材
            </Button>
          }
        />
      ) : (
        <>
          <div
            className={cn(
              GRID,
              "transition-opacity duration-200 ease-craft-out",
              pending ? "opacity-60" : "opacity-100"
            )}
            aria-busy={pending}
          >
            {visible.map((book, i) => (
              <BookCard key={book.id} {...book} index={i} />
            ))}
          </div>
          {visibleCount < filtered.length && (
            <div ref={sentinelRef} className="flex justify-center py-8" aria-hidden>
              <span className="text-sm text-muted-foreground">加载更多…</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

