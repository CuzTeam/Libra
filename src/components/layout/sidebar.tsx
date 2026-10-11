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
import { useTheme } from "@/components/theme-provider";
import { useApp } from "@/components/app-context";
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

const SUBJECT_GRADES: Record<string, string[]> = {
  语文: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级","高一","高二","高三"],
  数学: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级","高一","高二","高三"],
  英语: ["三年级","四年级","五年级","六年级","七年级","八年级","九年级","高一","高二","高三"],
  物理: ["八年级","九年级","高一","高二","高三"],
  化学: ["九年级","高一","高二","高三"],
  生物: ["七年级","八年级","高一","高二","高三"],
  历史: ["七年级","八年级","九年级","高一","高二","高三"],
  地理: ["七年级","八年级","高一","高二","高三"],
  道德与法治: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级"],
  科学: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级"],
  音乐: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级","高一","高二","高三"],
  美术: ["一年级","二年级","三年级","四年级","五年级","六年级","七年级","八年级","九年级","高一","高二","高三"],
};

const SUBJECTS = Object.keys(SUBJECT_GRADES);

function AnimatedSub({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(id);
    }
    setReady(false);
  }, [open]);

  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-150"
      style={{
        gridTemplateRows: ready ? "1fr" : "0fr",
        opacity: ready ? 1 : 0,
        transitionTimingFunction: ready ? "cubic-bezier(0.0, 0.0, 0.2, 1)" : "cubic-bezier(0.4, 0.0, 1, 1)",
      }}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

function CatalogNav() {
  const {
    subject, grade, publisher,
    setSubject, setGrade, setPublisher,
    publishers,
  } = useApp();
  const grades = subject ? SUBJECT_GRADES[subject] || [] : [];

  return (
    <SidebarGroup id="tour-subjects">
      <SidebarGroupLabel>教材</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {SUBJECTS.map((name) => (
            <SidebarMenuItem key={name}>
              <SidebarMenuButton
                isActive={subject === name}
                onClick={() => setSubject(name)}
              >
                {name}
              </SidebarMenuButton>
              <AnimatedSub open={subject === name && grades.length > 0}>
                <SidebarMenuSub>
                  {grades.map((value) => (
                    <SidebarMenuSubItem key={value}>
                      <SidebarMenuSubButton
                        isActive={grade === value}
                        onClick={() => setGrade(value)}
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
                          {publishers.map((name) => (
                            <SidebarMenuSubItem key={name}>
                              <SidebarMenuSubButton
                                isActive={publisher === name}
                                onClick={() => setPublisher(publisher === name ? "" : name)}
                                size="sm"
                              >
                                {name}
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </AnimatedSub>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </AnimatedSub>
            </SidebarMenuItem>
          ))}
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
              onClick={() => {
                if (item.href) actions.navigate(item.href);
                item.onSelect?.(actions);
              }}
            >
              <Icon />
              {item.label}
              {item.accessory === "theme-switch" && (
                <Switch
                  checked={ctx.isDark}
                  onClick={(event) => event.stopPropagation()}
                  onCheckedChange={(checked) => actions.setDark(checked)}
                  className="ml-auto"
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
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-2">
            <BookOpenIcon className="size-5" />
            <span className="text-lg font-bold">Libra</span>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <ScrollArea className="flex-1">
            <CatalogNav />
          </ScrollArea>
        </SidebarContent>
        <SidebarFooter>
          <FooterNav ctx={ctx} actions={actions} />
        </SidebarFooter>
      </Sidebar>

      {aboutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setAboutOpen(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 w-full max-w-sm shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <BookOpenIcon className="size-8" />
              <div>
                <h2 className="text-lg font-semibold">Libra</h2>
                <p className="text-sm text-muted-foreground">不再为了获取教材而担忧</p>
              </div>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>版本: 1.0.0</p>
              <p>浏览和下载智慧教育平台教材</p>
              <p>数据来源: 国家中小学智慧教育平台</p>
            </div>
            <Button variant="outline" className="w-full mt-4" onClick={() => setAboutOpen(false)}>
              关闭
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
