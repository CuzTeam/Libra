import {
  canonicalGrade,
  canonicalPublisher,
  canonicalStage,
  canonicalSubject,
  canonicalVolume,
  subjectMatches,
  type TextbookQuery,
} from "@/lib/query";
import { fetchAllTextbooks, type Textbook } from "@/lib/smartedu";

export type { TextbookQuery };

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

export function filterTextbooks(books: Textbook[], query: TextbookQuery): Textbook[] {
  const stage = query.stage ? canonicalStage(query.stage) : null;
  const subject = query.subject ? canonicalSubject(query.subject) : null;
  const grade = query.grade ? canonicalGrade(query.grade) : null;
  const volume = query.volume ? canonicalVolume(query.volume) : null;
  const publisher = query.publisher ? canonicalPublisher(query.publisher) : null;
  const title = query.title?.trim() || null;

  return books.filter((book) => {
    if (stage && book.stage !== stage) return false;
    if (subject && !subjectMatches(book.subject, subject)) return false;
    if (grade && !book.grade.includes(grade)) return false;
    if (publisher && !book.publisher.includes(publisher)) return false;
    if (volume && book.volume !== volume) return false;
    if (title && !book.title.includes(title)) return false;
    return true;
  });
}

export function summarizeTextbook(book: Textbook) {
  return {
    id: book.id,
    title: book.title,
    stage: book.stage,
    subject: book.subject,
    grade: book.grade,
    publisher: book.publisher,
    volume: book.volume,
    format: book.format,
    size: book.size,
  };
}
