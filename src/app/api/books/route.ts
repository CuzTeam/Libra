import { NextRequest, NextResponse } from "next/server";
import { filterTextbooks, getTextbooks } from "@/lib/catalog";
import { logError } from "@/lib/log";
import { normalizeQuery, parseQuery } from "@/lib/query";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const id = params.get("id");
  const rawQuery = params.get("q");
  const query = rawQuery
    ? parseQuery(rawQuery)
    : normalizeQuery({
        stage: params.get("stage"),
        subject: params.get("subject"),
        grade: params.get("grade"),
        publisher: params.get("publisher"),
        volume: params.get("volume"),
        title: params.get("title"),
      });

  let books;
  try {
    books = await getTextbooks();
  } catch (e: unknown) {
    logError("books", "catalog fetch failed", e);
    return NextResponse.json(
      { error: "教材列表加载失败，请稍后重试" },
      { status: 502 }
    );
  }

  if (id) {
    const book = books.find((item) => item.id === id);
    return NextResponse.json(book ? [book] : [], {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  }

  const results = filterTextbooks(books, query);

  return NextResponse.json(results, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
  });
}
