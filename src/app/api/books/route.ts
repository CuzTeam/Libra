import { NextRequest, NextResponse } from "next/server";
import { fetchAllTextbooks, type Textbook } from "@/lib/smartedu";
import { logError } from "@/lib/log";

let cachedBooks: Textbook[] | null = null;
let cacheTime = 0;
let loadingPromise: Promise<Textbook[]> | null = null;
const CACHE_TTL = 3600_000; // 1 hour

function getBooks(): Promise<Textbook[]> {
  if (cachedBooks && Date.now() - cacheTime < CACHE_TTL) {
    return Promise.resolve(cachedBooks);
  }
  if (!loadingPromise) {
    loadingPromise = fetchAllTextbooks()
      .then((books) => {
        cachedBooks = books;
        cacheTime = Date.now();
        return books;
      })
      .finally(() => {
        // Reset on failure too, so the next request can retry.
        loadingPromise = null;
      });
  }
  return loadingPromise;
}

const SUBJECT_ALIASES: Record<string, string> = {
  chinese: "语文", math: "数学", mathematics: "数学", english: "英语",
  physics: "物理", chemistry: "化学", biology: "生物", history: "历史",
  geography: "地理", politics: "道德与法治", ethics: "道德与法治",
  music: "音乐", art: "美术", pe: "体育与健康", science: "科学",
};

const GRADE_ALIASES: Record<string, string> = {
  "g1": "一年级", "g2": "二年级", "g3": "三年级",
  "g4": "四年级", "g5": "五年级", "g6": "六年级",
  "g7": "七年级", "g8": "八年级", "g9": "九年级",
};

const VOLUME_ALIASES: Record<string, string> = {
  "vol 1": "上册", "vol 2": "下册", "volume 1": "上册", "volume 2": "下册",
  first: "上册", second: "下册",
};

function normalize(value: string, aliases: Record<string, string>): string {
  return aliases[value.toLowerCase().trim()] || value;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const id = params.get("id");
  const subject = params.get("subject");
  const grade = params.get("grade");
  const publisher = params.get("publisher");
  const volume = params.get("volume");
  const title = params.get("title");

  let books: Textbook[];
  try {
    books = await getBooks();
  } catch (e: unknown) {
    logError("books", "catalog fetch failed", e);
    return NextResponse.json(
      { error: "教材列表加载失败，请稍后重试" },
      { status: 502 }
    );
  }

  if (id) {
    const book = books.find((b) => b.id === id);
    return NextResponse.json(book ? [book] : [], {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  }

  const normSubject = subject ? normalize(subject, SUBJECT_ALIASES) : null;
  const normGrade = grade ? normalize(grade, GRADE_ALIASES) : null;
  const normVolume = volume ? normalize(volume, VOLUME_ALIASES) : null;

  const results = books.filter((b) => {
    if (normSubject && !b.subject.includes(normSubject)) return false;
    if (normGrade && !b.grade.includes(normGrade)) return false;
    if (publisher && !b.publisher.includes(publisher)) return false;
    if (normVolume && !b.volume.includes(normVolume)) return false;
    if (title && !b.title.includes(title)) return false;
    return true;
  });

  return NextResponse.json(results, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
  });
}
