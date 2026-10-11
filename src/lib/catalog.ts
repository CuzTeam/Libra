import { fetchAllTextbooks, type Textbook } from "@/lib/smartedu";

let cachedBooks: Textbook[] | null = null;
let cacheTime = 0;
let loadingPromise: Promise<Textbook[]> | null = null;
const CACHE_TTL = 3600_000;

/** Shared catalog cache for the HTTP API and the MCP server. */
export function getTextbooks(): Promise<Textbook[]> {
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

export interface TextbookQuery {
  subject?: string | null;
  grade?: string | null;
  publisher?: string | null;
  volume?: string | null;
  title?: string | null;
}

export function filterTextbooks(books: Textbook[], query: TextbookQuery): Textbook[] {
  const subject = query.subject ? normalize(query.subject, SUBJECT_ALIASES) : null;
  const grade = query.grade ? normalize(query.grade, GRADE_ALIASES) : null;
  const volume = query.volume ? normalize(query.volume, VOLUME_ALIASES) : null;
  const publisher = query.publisher?.trim() || null;
  const title = query.title?.trim() || null;

  return books.filter((book) => {
    if (subject && !book.subject.includes(subject)) return false;
    if (grade && !book.grade.includes(grade)) return false;
    if (publisher && !book.publisher.includes(publisher)) return false;
    if (volume && !book.volume.includes(volume)) return false;
    if (title && !book.title.includes(title)) return false;
    return true;
  });
}

export function summarizeTextbook(book: Textbook) {
  return {
    id: book.id,
    title: book.title,
    subject: book.subject,
    grade: book.grade,
    publisher: book.publisher,
    volume: book.volume,
    format: book.format,
    size: book.size,
  };
}
