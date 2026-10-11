"use client";

import { usePathname } from "next/navigation";
import { CommandSearch } from "@/components/command-search";
import { SidebarTrigger } from "@/components/ui/sidebar";

interface TopbarTitle {
  title: string;
  match: (pathname: string) => boolean;
}

/** Route chrome lives here, not in individual pages. */
const TITLES: TopbarTitle[] = [
  { title: "教材详情", match: (pathname) => pathname.startsWith("/books/") },
  { title: "登录", match: (pathname) => pathname.startsWith("/login") },
  { title: "实验室", match: (pathname) => pathname.startsWith("/settings/experimental") },
  { title: "教材", match: (pathname) => pathname === "/" },
];

export function Topbar() {
  const pathname = usePathname();
  const title = TITLES.find((item) => item.match(pathname))?.title ?? "Libra";

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
      <SidebarTrigger className="shrink-0" />
      <h1 className="shrink-0 truncate text-sm font-medium max-sm:max-w-16">{title}</h1>
      <CommandSearch />
    </header>
  );
}
