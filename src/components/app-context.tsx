"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "@/lib/toast";

interface AppState {
  subject: string;
  grade: string;
  publisher: string;
  loggedIn: boolean;
  loginOpen: boolean;
  books: Book[];
  loading: boolean;
  settling: boolean;
  publishers: string[];
  setSubject: (s: string) => void;
  setGrade: (g: string) => void;
  setPublisher: (p: string) => void;
  setLoginOpen: (open: boolean) => void;
  login: (credential: { access_token: string; mac_key: string }) => void;
  logout: () => void;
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
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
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
    const raw = localStorage.getItem("smartedu_credential");
    setLoggedIn(!!raw);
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
        .then((data) => { cache.current.set(key, data); setBooks(data); })
        .catch(() => {});
      return;
    }
    setLoading(true);
    const params = new URLSearchParams();
    if (s) params.set("subject", s);
    if (g) params.set("grade", g);
    try {
      const resp = await fetch(`/api/books?${params}`);
      const data = await resp.json();
      cache.current.set(key, data);
      setBooks(data);
    } catch {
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

  function login(credential: { access_token: string; mac_key: string }) {
    localStorage.setItem("smartedu_credential", JSON.stringify(credential));
    setLoggedIn(true);
    setLoginOpen(false);
  }

  function logout() {
    localStorage.removeItem("smartedu_credential");
    setLoggedIn(false);
    toast("success", "已退出登录");
  }

  const publishers = subject
    ? [...new Set(books.map((b) => b.publisher).filter(Boolean))].sort()
    : [];

  return (
    <AppContext value={{
      subject,
      grade,
      publisher,
      loggedIn,
      loginOpen,
      books,
      loading,
      settling,
      publishers,
      setSubject,
      setGrade,
      setPublisher,
      setLoginOpen,
      login,
      logout,
    }}>
      {children}
    </AppContext>
  );
}
