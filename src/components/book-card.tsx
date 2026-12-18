"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { coverFallback, coverStatic } from "@/lib/cover-url";
import { cn } from "@/lib/utils";

const PAGES = 3;

interface BookCardProps {
  id: string;
  title: string;
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  cover_url: string;
  size: number;
  index?: number;
}

/**
 * A shelf card. At rest it is the flat card it always was; hover or keyboard
 * focus turns the face toward the viewer and the page block behind it shows
 * through. Nothing around the card moves.
 */
export function BookCard({
  id,
  title,
  subject,
  grade,
  publisher,
  volume,
  cover_url,
  index = 0,
}: BookCardProps) {
  const isAboveFold = index < 6;
  const [src, setSrc] = useState(cover_url ? coverStatic(cover_url, "sm") : "");
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <Link
      href={`/books/${id}`}
      title={title}
      className="book-shelf book-enter group/book block h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      <div className="book-stack">
        {/* Two pre-blurred shadow pairs: at rest, and gone soft and long when
            the book opens. Never a box-shadow, which would ring the swung face. */}
        <span aria-hidden className="book-shadow book-shadow-rest book-shadow-contact" />
        <span aria-hidden className="book-shadow book-shadow-rest book-shadow-ambient" />
        <span aria-hidden className="book-shadow book-shadow-open book-shadow-open-contact" />
        <span aria-hidden className="book-shadow book-shadow-open book-shadow-open-ambient" />

        {Array.from({ length: PAGES }).map((_, page) => (
          <span
            key={page}
            aria-hidden
            className="book-page"
            style={{ inset: `${3 + page}px`, "--page": page } as React.CSSProperties}
          >
            {page === PAGES - 1 ? (
              <span className="book-page-lines">
                <span style={{ width: "74%" }} />
                <span style={{ width: "88%" }} />
                <span style={{ width: "56%" }} />
                <span style={{ width: "80%" }} />
                <span style={{ width: "64%" }} />
              </span>
            ) : null}
          </span>
        ))}

        <Card className="book-face h-full gap-0 overflow-hidden py-0">
          <CardContent className="p-0">
            <div className="aspect-[3/4] bg-muted relative">
              {cover_url && !failed ? (
                <>
                  {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt=""
                    className={cn(
                      "size-full object-cover transition-opacity duration-200 ease-craft-out",
                      loaded ? "opacity-100" : "opacity-0"
                    )}
                    loading={isAboveFold ? "eager" : "lazy"}
                    decoding="async"
                    fetchPriority={isAboveFold ? "high" : "low"}
                    onLoad={() => setLoaded(true)}
                    onError={() => {
                      const fallback = coverFallback(cover_url, "sm");
                      if (src !== fallback) {
                        setSrc(fallback);
                        return;
                      }
                      setFailed(true);
                    }}
                  />
                </>
              ) : (
                <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
                  暂无封面
                </div>
              )}
            </div>
            <div className="p-3">
              <h3 className="mb-2 line-clamp-2 text-sm font-medium">{title}</h3>
              <div className="flex flex-wrap gap-1">
                {subject && <Badge variant="secondary">{subject}</Badge>}
                {grade && <Badge variant="outline">{grade}</Badge>}
                {volume && <Badge variant="outline">{volume}</Badge>}
              </div>
              <p className="mt-2 truncate text-xs text-muted-foreground">{publisher}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Link>
  );
}
