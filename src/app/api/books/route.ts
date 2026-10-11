import { NextRequest, NextResponse } from "next/server";
import { filterTextbooks, getTextbooks } from "@/lib/catalog";
import { logError } from "@/lib/log";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const id = params.get("id");
  const subject = params.get("subject");
  const grade = params.get("grade");
  const publisher = params.get("publisher");
  const volume = params.get("volume");
  const title = params.get("title");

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

  const results = filterTextbooks(books, { subject, grade, publisher, volume, title });

  return NextResponse.json(results, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
  });
}
