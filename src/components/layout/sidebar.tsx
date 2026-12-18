"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useTheme } from "@/components/theme-provider";
import { useApp } from "@/components/app-context";
import { CommandSearch } from "@/components/command-search";
import { CATALOG, OPEN_ABOUT_EVENT, STAGES } from "@/lib/subjects";
import { startTour } from "@/lib/tour";
import {
  BookOpenIcon,
  CircleHelpIcon,
  FlaskConicalIcon,
  InfoIcon,
  LogInIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react";

/** What a visibility rule is allowed to read. */
export interface SidebarNavContext {
  loggedIn: boolean;
  pathname: string;
  isDark: boolean;
}

/** Commands an item can run. Items do not reach into routers or dialogs. */
export interface SidebarActions {
  navigate: (href: string) => void;
  startTour: () => void;
  toggleTheme: () => void;
  setDark: (dark: boolean) => void;
  logout: () => void;
  openAbout: () => void;
}

export interface SidebarItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Replaces `icon` when the glyph depends on context (theme, auth, …). */
  iconFor?: (ctx: SidebarNavContext) => LucideIcon;
  /** Hidden when this returns false. Omitted means always shown. */
  visible?: (ctx: SidebarNavContext) => boolean;
  /** Highlight override. Links otherwise match `href`. */
  active?: (ctx: SidebarNavContext) => boolean;
  href?: string;
  onSelect?: (actions: SidebarActions) => void;
  tourId?: string;
  accessory?: "theme-switch";
}

/**
 * Footer entries, in order. Add an item here to show it; `visible` decides
 * when it is omitted.
 */
export const FOOTER_ITEMS: SidebarItem[] = [
  {
    id: "tour",
    label: "使用教程",
    icon: CircleHelpIcon,
    onSelect: (actions) => actions.startTour(),
  },
  {
    id: "lab",
    label: "实验室",
    icon: FlaskConicalIcon,
    href: "/settings/experimental",
    visible: (ctx) => ctx.loggedIn,
  },
  {
    id: "theme",
    label: "深色模式",
    icon: SunIcon,
    iconFor: (ctx) => (ctx.isDark ? MoonIcon : SunIcon),
    accessory: "theme-switch",
    tourId: "tour-theme",
    onSelect: (actions) => actions.toggleTheme(),
  },
  {
    id: "login",
    label: "登录",
    icon: LogInIcon,
    href: "/login",
    tourId: "tour-login",
    visible: (ctx) => !ctx.loggedIn,
  },
  {
    id: "logout",
    label: "退出登录",
    icon: LogOutIcon,
    tourId: "tour-login",
    visible: (ctx) => ctx.loggedIn,
    onSelect: (actions) => actions.logout(),
  },
  {
    id: "about",
    label: "关于",
    icon: InfoIcon,
    onSelect: (actions) => actions.openAbout(),
  },
];

export function visibleFooterItems(ctx: SidebarNavContext): SidebarItem[] {
  return FOOTER_ITEMS.filter((item) => item.visible?.(ctx) ?? true);
}

function itemIsActive(item: SidebarItem, ctx: SidebarNavContext): boolean {
  if (item.active) return item.active(ctx);
  if (!item.href) return false;
  return ctx.pathname === item.href || ctx.pathname.startsWith(`${item.href}/`);
}

function AnimatedSub({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [shown, setShown] = useState(open);
  const [expanded, setExpanded] = useState(false);

  if (open && !shown) {
    setShown(true);
    setExpanded(false);
  }

  useEffect(() => {
    if (!shown) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setExpanded(open));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [open, shown]);

  useEffect(() => {
    if (open || !shown) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(() => setShown(false), reduce ? 0 : 170);
    return () => window.clearTimeout(id);
  }, [open, shown]);

  if (!shown) return null;

  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-200 ease-craft-inout"
      style={{
        gridTemplateRows: expanded ? "1fr" : "0fr",
        opacity: expanded ? 1 : 0,
      }}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

function CatalogNav() {
  const {
    stage, subject, grade, publisher,
    setStage, setSubject, setGrade, setPublisher,
    publishers,
  } = useApp();

  return (
    <SidebarGroup id="tour-subjects">
      <SidebarGroupLabel>教材</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {STAGES.map((stageName) => {
            const subjects = Object.keys(CATALOG[stageName]);
            return (
              <SidebarMenuItem key={stageName}>
                <SidebarMenuButton
                  isActive={stage === stageName && !subject}
                  onClick={() => setStage(stageName)}
                >
                  {stageName}
                </SidebarMenuButton>
                <AnimatedSub open={stage === stageName}>
                  <SidebarMenuSub>
                    {subjects.map((name) => {
                      const grades = CATALOG[stageName][name];
                      return (
                        <SidebarMenuSubItem key={name}>
                          <SidebarMenuSubButton
                            isActive={subject === name}
                            onClick={() => setSubject(name)}
                          >
                            {name}
                          </SidebarMenuSubButton>
                          <AnimatedSub open={subject === name && grades.length > 0}>
                            <SidebarMenuSub>
                              {grades.map((value) => (
                                <SidebarMenuSubItem key={value}>
                                  <SidebarMenuSubButton
                                    isActive={grade === value}
                                    onClick={() => setGrade(value)}
                                    size="sm"
                                  >
                                    {value}
                                  </SidebarMenuSubButton>
                                  <AnimatedSub open={grade === value && publishers.length > 0}>
                                    <SidebarMenuSub>
                                      <SidebarMenuSubItem>
                                        <SidebarMenuSubButton
                                          isActive={publisher === ""}
                                          onClick={() => setPublisher("")}
                                          size="sm"
                                        >
                                          全部出版社
                                        </SidebarMenuSubButton>
                                      </SidebarMenuSubItem>
                                      {publishers.map((publisherName) => (
                                        <SidebarMenuSubItem key={publisherName}>
                                          <SidebarMenuSubButton
                                            isActive={publisher === publisherName}
                                            onClick={() => setPublisher(publisher === publisherName ? "" : publisherName)}
                                            size="sm"
                                          >
                                            {publisherName}
                                          </SidebarMenuSubButton>
                                        </SidebarMenuSubItem>
                                      ))}
                                    </SidebarMenuSub>
                                  </AnimatedSub>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </AnimatedSub>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                </AnimatedSub>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function FooterNav({
  ctx,
  actions,
}: {
  ctx: SidebarNavContext;
  actions: SidebarActions;
}) {
  const items = visibleFooterItems(ctx);

  return (
    <SidebarMenu>
      {items.map((item) => {
        const Icon = item.iconFor?.(ctx) ?? item.icon;
        return (
          <SidebarMenuItem key={item.id} id={item.tourId}>
            <SidebarMenuButton
              isActive={itemIsActive(item, ctx)}
              tooltip={item.label}
              onClick={() => {
                if (item.href) actions.navigate(item.href);
                item.onSelect?.(actions);
              }}
            >
              <Icon />
              <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
              {item.accessory === "theme-switch" && (
                <Switch
                  checked={ctx.isDark}
                  onClick={(event) => event.stopPropagation()}
                  onCheckedChange={(checked) => actions.setDark(checked)}
                  className="ml-auto group-data-[collapsible=icon]:hidden"
                />
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AppSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { loggedIn, logout } = useApp();
  const { setOpenMobile } = useSidebar();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const open = () => setAboutOpen(true);
    window.addEventListener(OPEN_ABOUT_EVENT, open);
    return () => window.removeEventListener(OPEN_ABOUT_EVENT, open);
  }, []);

  const isDark = mounted && (theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
  const ctx: SidebarNavContext = { loggedIn, pathname, isDark };
  const actions: SidebarActions = {
    navigate: (href) => {
      setOpenMobile(false);
      router.push(href);
    },
    startTour: () => startTour(() => setOpenMobile(true)),
    toggleTheme: () => setTheme(isDark ? "light" : "dark"),
    setDark: (dark) => setTheme(dark ? "dark" : "light"),
    logout,
    openAbout: () => setAboutOpen(true),
  };

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <BookOpenIcon className="size-5 shrink-0" />
            <span className="text-lg font-bold group-data-[collapsible=icon]:hidden">Libra</span>
          </div>
          <CommandSearch />
        </SidebarHeader>
        <SidebarContent>
          <ScrollArea className="flex-1 group-data-[collapsible=icon]:hidden">
            <CatalogNav />
          </ScrollArea>
        </SidebarContent>
        <SidebarFooter>
          <FooterNav ctx={ctx} actions={actions} />
        </SidebarFooter>
      </Sidebar>

      <Modal
        open={aboutOpen}
        onOpenChange={setAboutOpen}
        title="关于 Libra"
        description="版本、用途和数据来源"
        className="max-w-sm rounded-xl border bg-card p-6 text-card-foreground shadow-xl"
      >
        <div className="flex items-center gap-3">
          <BookOpenIcon className="size-8" />
          <div>
            <h2 className="text-lg font-semibold">Libra</h2>
            <p className="text-sm text-muted-foreground">不再为了获取教材而担忧</p>
          </div>
        </div>
        <dl className="mt-5 flex flex-col gap-2 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">版本</dt>
            <dd className="tabular-nums">1.0.0</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">用途</dt>
            <dd>浏览和下载教材</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">数据来源</dt>
            <dd>
              <a
                href="https://basic.smartedu.cn/"
                target="_blank"
                rel="noreferrer noopener"
                className="underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                国家中小学智慧教育平台
              </a>
            </dd>
          </div>
        </dl>
        <Button variant="outline" className="mt-5 w-full" onClick={() => setAboutOpen(false)}>
          关闭
        </Button>
      </Modal>
    </>
  );
}
