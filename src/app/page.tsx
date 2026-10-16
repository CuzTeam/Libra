"use client";

import { useState, useEffect, useRef } from "react";
import { useApp } from "@/components/app-context";
import { BookCard } from "@/components/book-card";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 36;

export default function Home() {
  const { stage, subject, grade, publisher, books, loading, settling } = useApp();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const filtered = books.filter((b) => {
    if (publisher && b.publisher !== publisher) return false;
    return true;
  });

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

  return (
    <div className="px-4 pt-3 pb-4">
      {(stage || subject || grade || publisher) && (
        <p className="mb-2 text-sm text-muted-foreground">
          {[stage, subject, grade, publisher].filter(Boolean).join(" · ")}
        </p>
      )}

      <div>
        {loading || settling ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            暂无结果
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {visible.map((book, i) => (
                <BookCard key={book.id} {...book} index={i} />
              ))}
            </div>
            {visibleCount < filtered.length && (
              <div ref={sentinelRef} className="flex justify-center py-8">
                <span className="text-sm text-muted-foreground">加载更多...</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
