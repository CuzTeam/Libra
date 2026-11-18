"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { notifySuccess, notifyWarning } from "@/lib/notify";
import { logError, logWarn } from "@/lib/log";
import {
  clearCredential,
  isCredentialExpired,
  readCredential,
  writeCredential,
  type Credential,
} from "@/lib/auth";
import { formatQuery, normalizeQuery, parseQuery } from "@/lib/query";

interface AppState {
  stage: string;
  subject: string;
  grade: string;
  publisher: string;
  credential: Credential | null;
  loggedIn: boolean;
  authReady: boolean;
  books: Book[];
  loading: boolean;
  settling: boolean;
  /** The last catalog read failed and nothing is on screen to show for it. */
  booksError: boolean;
  publishers: string[];
  setStage: (stage: string) => void;
  setSubject: (subject: string) => void;
  setGrade: (grade: string) => void;
  setPublisher: (publisher: string) => void;
  selectCatalog: (stage?: string, subject?: string, grade?: string, publisher?: string) => void;
  retryBooks: () => void;
  login: (credential: Credential) => void;
  logout: () => void;
  handleAuthExpired: () => void;
}

interface Book {
  id: string;
  title: string;
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  cover_url: string;
  size: number;
}

const AppContext = createContext<AppState | null>(null);

function readCatalog(params: URLSearchParams) {
  const raw = params.get("q");
  const parsed = raw
    ? parseQuery(raw)
    : normalizeQuery({
        stage: params.get("stage"),
        subject: params.get("subject"),
        grade: params.get("grade"),
        publisher: params.get("publisher"),
      });
  return {
    stage: parsed.stage || "",
    subject: parsed.subject || "",
    grade: parsed.grade || "",
    publisher: parsed.publisher || "",
  };
}

function catalogHref(stage: string, subject: string, grade: string, publisher: string): string {
  const q = formatQuery({ stage, subject, grade, publisher });
  if (!q) return "/";
  return `/?${new URLSearchParams({ q })}`;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialCatalog = readCatalog(searchParams);
  const [stage, setStageRaw] = useState(initialCatalog.stage);
  const [subject, setSubjectRaw] = useState(initialCatalog.subject);
  const [grade, setGradeRaw] = useState(initialCatalog.grade);
  const [publisher, setPublisherRaw] = useState(initialCatalog.publisher);
  const [credential, setCredential] = useState<Credential | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [settling, setSettling] = useState(false);
  const [booksError, setBooksError] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const cache = useRef(new Map<string, Book[]>());

  function syncUrl(nextStage: string, s: string, g: string, p: string) {
    const target = catalogHref(nextStage, s, g, p);
    if (pathname !== "/") {
      router.push(target);
    } else {
      window.history.replaceState(null, "", target);
    }
  }

  useEffect(() => {
    const stored = readCredential();
    if (stored && isCredentialExpired(stored)) {
      // Expired login: drop the credential and every auth cookie.
      clearCredential();
      notifyWarning("auth", "登录已过期，请重新登录");
    } else if (stored) {
      setCredential(stored);
    }
    setAuthReady(true);
  }, []);

  const fetchBooks = useCallback(async (nextStage: string, s: string, g: string) => {
    const key = `${nextStage}|${s}|${g}`;
    const cached = cache.current.get(key);
    if (cached) {
      setBooks(cached);
      setLoading(false);
      const q = formatQuery({ stage: nextStage, subject: s, grade: g });
      fetch(`/api/books${q ? `?${new URLSearchParams({ q })}` : ""}`)
        .then((r) => r.json())
        .then((data) => {
          if (!Array.isArray(data)) return;
          cache.current.set(key, data);
          setBooks(data);
        })
        .catch((e: unknown) => logWarn("books", "background refresh failed", e));
      return;
    }
    setLoading(true);
    setBooksError(false);
    const q = formatQuery({ stage: nextStage, subject: s, grade: g });
    try {
      const resp = await fetch(`/api/books${q ? `?${new URLSearchParams({ q })}` : ""}`);
      const data = await resp.json();
      if (!Array.isArray(data)) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      cache.current.set(key, data);
      setBooks(data);
      setBooksError(false);
    } catch (e: unknown) {
      // The failure stays where the list is, with a retry; a toast would leave
      // with the reason after four seconds.
      logError("books", "catalog fetch failed", e);
      setBooks([]);
      setBooksError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const catalog = readCatalog(params);
    fetchBooks(catalog.stage, catalog.subject, catalog.grade);
    const legacy = params.has("stage") || params.has("subject") || params.has("grade") || params.has("publisher");
    if (legacy && window.location.pathname === "/") {
      window.history.replaceState(
        null,
        "",
        catalogHref(catalog.stage, catalog.subject, catalog.grade, catalog.publisher)
      );
    }
  }, [fetchBooks]);

  function settle() {
    setSettling(true);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setSettling(false), 180);
  }

  function setStage(next: string) {
    settle();
    if (next === stage && !subject) {
      setStageRaw("");
      setSubjectRaw("");
      setGradeRaw("");
      setPublisherRaw("");
      syncUrl("", "", "", "");
      fetchBooks("", "", "");
      return;
    }
    setStageRaw(next);
    setSubjectRaw("");
    setGradeRaw("");
    setPublisherRaw("");
    syncUrl(next, "", "", "");
    fetchBooks(next, "", "");
  }

  function setSubject(s: string) {
    settle();
    if (s === subject) {
      setSubjectRaw("");
      setGradeRaw("");
      setPublisherRaw("");
      syncUrl(stage, "", "", "");
      fetchBooks(stage, "", "");
      return;
    }
    setSubjectRaw(s);
    setGradeRaw("");
    setPublisherRaw("");
    syncUrl(stage, s, "", "");
    fetchBooks(stage, s, "");
  }

  function setGrade(g: string) {
    settle();
    if (g === grade) {
      setGradeRaw("");
      setPublisherRaw("");
      syncUrl(stage, subject, "", "");
      fetchBooks(stage, subject, "");
      return;
    }
    setGradeRaw(g);
    setPublisherRaw("");
    syncUrl(stage, subject, g, "");
    fetchBooks(stage, subject, g);
  }

  function setPublisher(p: string) {
    setPublisherRaw(p);
    syncUrl(stage, subject, grade, p);
  }

  function selectCatalog(nextStage = "", s = "", g = "", p = "") {
    settle();
    setStageRaw(nextStage);
    setSubjectRaw(s);
    setGradeRaw(g);
    setPublisherRaw(p);
    syncUrl(nextStage, s, g, p);
    fetchBooks(nextStage, s, g);
  }

  function clearServerSession() {
    void fetch("/api/logout", { method: "POST" }).catch((e: unknown) =>
      logWarn("auth", "logout request failed", e)
    );
  }

  function loginUrl(): string {
    if (!pathname || pathname === "/login") return "/login";
    return `/login?redirect=${encodeURIComponent(pathname)}`;
  }

  function login(next: Credential) {
    writeCredential(next);
    setCredential(next);
  }

  function logout() {
    clearCredential();
    clearServerSession();
    setCredential(null);
    notifySuccess("auth", "已退出登录");
  }

  /** Access token rejected by the API: wipe auth state and go to the login page. */
  function handleAuthExpired() {
    clearCredential();
    clearServerSession();
    setCredential(null);
    notifyWarning("auth", "登录已过期，请重新登录");
    router.push(loginUrl());
  }

  const loggedIn = credential !== null;

  function retryBooks() {
    cache.current.delete(`${stage}|${subject}|${grade}`);
    void fetchBooks(stage, subject, grade);
  }

  const publishers = subject
    ? [...new Set(books.map((b) => b.publisher).filter(Boolean))].sort()
    : [];

  return (
    <AppContext value={{
      stage,
      subject,
      grade,
      publisher,
      credential,
      loggedIn,
      authReady,
      books,
      loading,
      settling,
      booksError,
      publishers,
      setStage,
      setSubject,
      setGrade,
      setPublisher,
      selectCatalog,
      retryBooks,
      login,
      logout,
      handleAuthExpired,
    }}>
      {children}
    </AppContext>
  );
}
