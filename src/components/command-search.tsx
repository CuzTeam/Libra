"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  BookOpenIcon,
  CircleHelpIcon,
  FlaskConicalIcon,
  InfoIcon,
  LogInIcon,
  LogOutIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "@/components/app-context";
import { useSidebar } from "@/components/ui/sidebar";
import { useTheme } from "@/components/theme-provider";
import { coverStatic } from "@/lib/cover-url";
import { CATALOG, OPEN_ABOUT_EVENT, STAGES } from "@/lib/subjects";
import { startTour } from "@/lib/tour";
import { cn } from "@/lib/utils";

interface CatalogBook {
  id: string;
  title: string;
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  cover_url: string;
}

interface SearchItem {
  id: string;
  group: "功能" | "学科" | "教材";
  title: string;
  hint: string;
  icon?: LucideIcon;
  cover?: string;
  run: () => void;
}

let catalogCache: CatalogBook[] | null = null;
let catalogPromise: Promise<CatalogBook[]> | null = null;

function loadCatalog(): Promise<CatalogBook[]> {
  if (catalogCache) return Promise.resolve(catalogCache);
  if (!catalogPromise) {
    catalogPromise = fetch("/api/books")
      .then(async (resp) => {
        const data = await resp.json();
        if (!Array.isArray(data)) throw new Error("catalog");
        catalogCache = data;
        return data as CatalogBook[];
      })
      .catch((error: unknown) => {
        catalogPromise = null;
        throw error;
      });
  }
  return catalogPromise;
}

function queryParts(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function matches(text: string, query: string): boolean {
  const parts = queryParts(query);
  if (parts.length === 0) return true;
  const hay = text.toLowerCase();
  return parts.every((part) => hay.includes(part));
}

function hits(text: string, query: string): boolean {
  const parts = queryParts(query);
  const hay = text.toLowerCase();
  return parts.some((part) => hay.includes(part));
}

export function CommandSearch() {
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const { theme, setTheme } = useTheme();
  const { loggedIn, books, selectCatalog, logout } = useApp();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [catalog, setCatalog] = useState<CatalogBook[] | null>(catalogCache);
  const [catalogError, setCatalogError] = useState(false);
  const [shortcut, setShortcut] = useState("⌘K");
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const isDark = mounted && (theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    setShortcut(mac ? "⌘K" : "Ctrl K");
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setShown(true);
      setQuery("");
      setActive(0);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(false);
      return;
    }
    const timer = setTimeout(() => setShown(false), 150);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open || catalogCache) return;
    let cancel = false;
    loadCatalog().then(
      (next) => { if (!cancel) setCatalog(next); },
      () => { if (!cancel) setCatalogError(true); },
    );
    return () => { cancel = true; };
  }, [open]);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) triggerRef.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
  }

  function choose(run: () => void) {
    setOpen(false);
    setOpenMobile(false);
    run();
  }

  const items = useMemo(() => {
    const q = query.trim();
    const next: SearchItem[] = [];
    const features: Array<Omit<SearchItem, "group"> & { show: boolean }> = [
      {
        id: "home",
        title: "全部教材",
        hint: "首页",
        icon: BookOpenIcon,
        show: true,
        run: () => choose(() => selectCatalog()),
      },
      {
        id: "tour",
        title: "使用教程",
        hint: "引导",
        icon: CircleHelpIcon,
        show: true,
        run: () => choose(() => startTour(() => setOpenMobile(true))),
      },
      {
        id: "lab",
        title: "实验室",
        hint: "设置",
        icon: FlaskConicalIcon,
        show: loggedIn,
        run: () => choose(() => router.push("/settings/experimental")),
      },
      {
        id: "theme",
        title: isDark ? "浅色模式" : "深色模式",
        hint: "外观",
        icon: isDark ? SunIcon : MoonIcon,
        show: true,
        run: () => choose(() => setTheme(isDark ? "light" : "dark")),
      },
      {
        id: "login",
        title: "登录",
        hint: "账号",
        icon: LogInIcon,
        show: !loggedIn,
        run: () => choose(() => router.push("/login")),
      },
      {
        id: "logout",
        title: "退出登录",
        hint: "账号",
        icon: LogOutIcon,
        show: loggedIn,
        run: () => choose(() => logout()),
      },
      {
        id: "about",
        title: "关于",
        hint: "Libra",
        icon: InfoIcon,
        show: true,
        run: () => choose(() => window.dispatchEvent(new Event(OPEN_ABOUT_EVENT))),
      },
    ];

    for (const feature of features) {
      if (!feature.show) continue;
      const blob = `${feature.title} ${feature.hint} 功能`;
      if (q && !matches(blob, q) && !matches(feature.id, q)) continue;
      next.push({ ...feature, group: "功能" });
    }

    if (q) {
      let subjectCount = 0;
      for (const stageName of STAGES) {
        if (hits(stageName, q) && subjectCount < 8) {
          next.push({
            id: `stage-${stageName}`,
            group: "学科",
            title: stageName,
            hint: "学段",
            icon: BookOpenIcon,
            run: () => choose(() => selectCatalog(stageName)),
          });
          subjectCount += 1;
        }
        for (const name of Object.keys(CATALOG[stageName])) {
          if (subjectCount >= 8) break;
          if (hits(name, q)) {
            next.push({
              id: `subject-${stageName}-${name}`,
              group: "学科",
              title: `${stageName} · ${name}`,
              hint: "学科",
              icon: BookOpenIcon,
              run: () => choose(() => selectCatalog(stageName, name)),
            });
            subjectCount += 1;
          }
          for (const grade of CATALOG[stageName][name]) {
            if (subjectCount >= 8) break;
            if (!hits(grade, q)) continue;
            next.push({
              id: `grade-${stageName}-${name}-${grade}`,
              group: "学科",
              title: `${stageName} · ${name} · ${grade}`,
              hint: "年级",
              icon: BookOpenIcon,
              run: () => choose(() => selectCatalog(stageName, name, grade)),
            });
            subjectCount += 1;
          }
        }
      }

      const source = catalog ?? books;
      const seen = new Set<string>();
      for (const book of source) {
        if (!book.publisher || seen.has(book.publisher)) continue;
        seen.add(book.publisher);
        if (!hits(book.publisher, q)) continue;
        if (subjectCount >= 12) break;
        next.push({
          id: `publisher-${book.publisher}`,
          group: "学科",
          title: book.publisher,
          hint: "出版社",
          icon: BookOpenIcon,
          run: () => choose(() => selectCatalog("", "", "", book.publisher)),
        });
        subjectCount += 1;
        if ([...seen].filter((name) => hits(name, q)).length >= 4) break;
      }
    }

    const pool = q ? (catalog ?? books) : (books.length > 0 ? books : (catalog ?? []));
    const ranked = pool
      .map((book) => {
        const blob = `${book.title} ${book.subject} ${book.grade} ${book.publisher} ${book.volume}`;
        if (q && !matches(blob, q)) return null;
        const title = book.title.toLowerCase();
        const needle = q.toLowerCase();
        let score = 1;
        if (needle && title.includes(needle)) score += 5;
        if (needle && title.startsWith(needle)) score += 2;
        return { book, score };
      })
      .filter((row): row is { book: CatalogBook; score: number } => row !== null)
      .sort((a, b) => (q ? b.score - a.score : 0))
      .slice(0, q ? 8 : 6);

    for (const { book } of ranked) {
      next.push({
        id: `book-${book.id}`,
        group: "教材",
        title: book.title,
        hint: [book.grade, book.volume, book.publisher].filter(Boolean).join(" · "),
        cover: book.cover_url,
        run: () => choose(() => router.push(`/books/${book.id}`)),
      });
    }

    return next;
    // choose is recreated each render and only closes over stable callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, catalog, books, loggedIn, isDark, selectCatalog, logout, router, setOpenMobile, setTheme]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>("[data-active=true]");
    node?.scrollIntoView({ block: "nearest" });
  }, [active, items.length]);

  function onInputKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (items.length === 0 ? 0 : (index + 1) % items.length));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (items.length === 0 ? 0 : (index - 1 + items.length) % items.length));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      items[active]?.run();
    }
  }

  const groups = ["功能", "学科", "教材"] as const;
  let cursor = -1;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="搜索"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background/40 px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
      >
        <SearchIcon className="size-4 shrink-0" />
        <span className="truncate group-data-[collapsible=icon]:hidden">搜索书名、功能...</span>
        <kbd className="ml-auto hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden sm:inline">
          {shortcut}
        </kbd>
      </button>

      {shown && createPortal(
        <div className="fixed inset-0 z-[80]" data-state={open ? "open" : "closed"}>
          <div
            className="search-backdrop absolute inset-0 bg-black/45 backdrop-blur-md"
            data-state={open ? "open" : "closed"}
            onClick={close}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="搜索"
            data-state={open ? "open" : "closed"}
            className="search-panel absolute left-1/2 top-3 flex max-h-[min(40rem,calc(100svh-1.5rem))] w-[min(40rem,calc(100%-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl sm:top-[14vh]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b px-3">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onInputKey}
                placeholder="搜索功能或教材..."
                className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>

            <div ref={listRef} className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {items.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  {catalogError && query ? "教材搜索暂不可用" : "没有找到相关结果"}
                </p>
              ) : groups.map((group) => {
                const rows = items.filter((item) => item.group === group);
                if (rows.length === 0) return null;
                return (
                  <div key={group} className="mb-1">
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">{group}</p>
                    {rows.map((item) => {
                      cursor += 1;
                      const index = cursor;
                      const selected = index === active;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          data-active={selected ? "true" : "false"}
                          onMouseEnter={() => setActive(index)}
                          onClick={item.run}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm",
                            selected ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                          )}
                        >
                          {item.cover ? (
                            <img
                              src={coverStatic(item.cover, "sm")}
                              alt=""
                              className="size-8 shrink-0 rounded object-cover"
                            />
                          ) : item.icon ? (
                            <item.icon className="size-4 shrink-0 opacity-80" />
                          ) : null}
                          <span className="min-w-0 flex-1 truncate">{item.title}</span>
                          {item.hint && (
                            <span className={cn("hidden max-w-[45%] truncate text-xs sm:inline", selected ? "opacity-80" : "text-muted-foreground")}>
                              {item.hint}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              {query && !catalog && !catalogError && (
                <p className="px-3 py-2 text-xs text-muted-foreground">正在查找教材…</p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-3 border-t bg-popover px-3 py-2 text-[11px] text-muted-foreground">
              <span className="hidden sm:inline">↑↓ 移动</span>
              <span className="hidden sm:inline">↵ 打开</span>
              <span className="hidden sm:inline">esc 关闭</span>
              <span className="sm:hidden">点击空白处关闭</span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
