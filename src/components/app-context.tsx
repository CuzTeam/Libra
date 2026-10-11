"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notify";
import { logWarn } from "@/lib/log";
import {
  clearCredential,
  isCredentialExpired,
  readCredential,
  writeCredential,
  type Credential,
} from "@/lib/auth";

interface AppState {
  subject: string;
  grade: string;
  publisher: string;
  credential: Credential | null;
  loggedIn: boolean;
  authReady: boolean;
  books: Book[];
  loading: boolean;
  settling: boolean;
  publishers: string[];
  setSubject: (s: string) => void;
  setGrade: (g: string) => void;
  setPublisher: (p: string) => void;
  selectCatalog: (subject: string, grade?: string, publisher?: string) => void;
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

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [subject, setSubjectRaw] = useState(() => searchParams.get("subject") || "");
  const [grade, setGradeRaw] = useState(() => searchParams.get("grade") || "");
  const [publisher, setPublisherRaw] = useState(() => searchParams.get("publisher") || "");
  const [credential, setCredential] = useState<Credential | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [settling, setSettling] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const cache = useRef(new Map<string, Book[]>());

  function syncUrl(s: string, g: string, p: string) {
    const params = new URLSearchParams();
    if (s) params.set("subject", s);
    if (g) params.set("grade", g);
    if (p) params.set("publisher", p);
    const qs = params.toString();
    const target = qs ? `/?${qs}` : "/";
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

  const fetchBooks = useCallback(async (s: string, g: string) => {
    const key = `${s}|${g}`;
    const cached = cache.current.get(key);
    if (cached) {
      setBooks(cached);
      setLoading(false);
      const params = new URLSearchParams();
      if (s) params.set("subject", s);
      if (g) params.set("grade", g);
      fetch(`/api/books?${params}`)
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
    const params = new URLSearchParams();
    if (s) params.set("subject", s);
    if (g) params.set("grade", g);
    try {
      const resp = await fetch(`/api/books?${params}`);
      const data = await resp.json();
      if (!Array.isArray(data)) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      cache.current.set(key, data);
      setBooks(data);
    } catch (e: unknown) {
      notifyError("books", "教材列表加载失败，请稍后重试", e);
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initSubject = searchParams.get("subject") || "";
    const initGrade = searchParams.get("grade") || "";
    fetchBooks(initSubject, initGrade);
  }, [fetchBooks]);

  function settle() {
    setSettling(true);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setSettling(false), 180);
  }

  function setSubject(s: string) {
    settle();
    if (s === subject) {
      setSubjectRaw("");
      setGradeRaw("");
      setPublisherRaw("");
      syncUrl("", "", "");
      fetchBooks("", "");
      return;
    }
    setSubjectRaw(s);
    setGradeRaw("");
    setPublisherRaw("");
    syncUrl(s, "", "");
    fetchBooks(s, "");
  }

  function setGrade(g: string) {
    settle();
    if (g === grade) {
      setGradeRaw("");
      setPublisherRaw("");
      syncUrl(subject, "", "");
      fetchBooks(subject, "");
      return;
    }
    setGradeRaw(g);
    setPublisherRaw("");
    syncUrl(subject, g, "");
    fetchBooks(subject, g);
  }

  function setPublisher(p: string) {
    setPublisherRaw(p);
    syncUrl(subject, grade, p);
  }

  function selectCatalog(s: string, g = "", p = "") {
    settle();
    setSubjectRaw(s);
    setGradeRaw(g);
    setPublisherRaw(p);
    syncUrl(s, g, p);
    fetchBooks(s, g);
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

  const publishers = subject
    ? [...new Set(books.map((b) => b.publisher).filter(Boolean))].sort()
    : [];

  return (
    <AppContext value={{
      subject,
      grade,
      publisher,
      credential,
      loggedIn,
      authReady,
      books,
      loading,
      settling,
      publishers,
      setSubject,
      setGrade,
      setPublisher,
      selectCatalog,
      login,
      logout,
      handleAuthExpired,
    }}>
      {children}
    </AppContext>
  );
}
