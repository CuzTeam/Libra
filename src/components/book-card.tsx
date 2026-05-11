"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { coverStatic, coverFallback } from "@/lib/cover-url";
import Link from "next/link";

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

  return (
    <Link href={`/books/${id}`}>
      <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer overflow-hidden">
        <CardContent className="p-0">
          <div className="aspect-[3/4] bg-muted">
            {cover_url ? (
              <img
                src={src}
                alt={title}
                className="size-full object-cover"
                loading={isAboveFold ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={isAboveFold ? "high" : "low"}
                onError={() => setSrc(coverFallback(cover_url, "sm"))}
              />
            ) : (
              <div className="size-full flex items-center justify-center text-muted-foreground text-xs">
                暂无封面
              </div>
            )}
          </div>
          <div className="p-3">
            <h3 className="font-medium text-sm line-clamp-2 mb-2">{title}</h3>
            <div className="flex flex-wrap gap-1">
              {subject && <Badge variant="secondary">{subject}</Badge>}
              {grade && <Badge variant="outline">{grade}</Badge>}
              {volume && <Badge variant="outline">{volume}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mt-2 truncate">
              {publisher}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
