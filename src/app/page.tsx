"use client";

import { useState, useEffect, useRef } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useApp } from "@/components/app-context";
import { BookCard } from "@/components/book-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { SearchIcon } from "lucide-react";

const PAGE_SIZE = 36;

export default function Home() {
  const { subject, grade, publisher, books, loading, settling } = useApp();
  const [titleFilter, setTitleFilter] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const filtered = books.filter((b) => {
    if (publisher && b.publisher !== publisher) return false;
    if (titleFilter && !b.title.includes(titleFilter)) return false;
    return true;
  });

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [subject, grade, publisher, titleFilter]);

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
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-background/95 backdrop-blur px-4 py-3">
        <SidebarTrigger />
        <div className="relative flex-1 max-w-md">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="搜索书名..."
            value={titleFilter}
            onChange={(e) => setTitleFilter(e.target.value)}
          />
        </div>
        {subject && (
          <span className="text-sm text-muted-foreground hidden sm:inline">
            {subject}{grade ? ` · ${grade}` : ""}{publisher ? ` · ${publisher}` : ""}
          </span>
        )}
      </header>

      <div className="p-4">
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
    </>
  );
}
