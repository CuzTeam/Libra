"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { useApp } from "@/components/app-context";
import { BookOpenIcon, MoonIcon, SunIcon, LogInIcon, LogOutIcon, CircleHelpIcon, InfoIcon } from "lucide-react";
import { startTour } from "@/lib/tour";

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

export function AppSidebar() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const {
    subject, grade, publisher,
    setSubject, setGrade, setPublisher,
    publishers, loggedIn, logout,
  } = useApp();
  const { setOpenMobile } = useSidebar();
  const [aboutOpen, setAboutOpen] = useState(false);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const isDark = mounted && (theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
  const grades = subject ? SUBJECT_GRADES[subject] || [] : [];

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
          <SidebarGroup id="tour-subjects">
            <SidebarGroupLabel>教材</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {SUBJECTS.map((s) => (
                  <SidebarMenuItem key={s}>
                    <SidebarMenuButton
                      isActive={subject === s}
                      onClick={() => setSubject(s)}
                    >
                      {s}
                    </SidebarMenuButton>
                    <AnimatedSub open={subject === s && grades.length > 0}>
                      <SidebarMenuSub>
                        {grades.map((g) => (
                          <SidebarMenuSubItem key={g}>
                            <SidebarMenuSubButton
                              isActive={grade === g}
                              onClick={() => setGrade(g)}
                            >
                              {g}
                            </SidebarMenuSubButton>
                            <AnimatedSub open={grade === g && publishers.length > 0}>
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
                                {publishers.map((p) => (
                                  <SidebarMenuSubItem key={p}>
                                    <SidebarMenuSubButton
                                      isActive={publisher === p}
                                      onClick={() => setPublisher(publisher === p ? "" : p)}
                                      size="sm"
                                    >
                                      {p}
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
        </ScrollArea>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => startTour(() => setOpenMobile(true))}>
              <CircleHelpIcon />
              使用教程
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem id="tour-theme">
            <SidebarMenuButton onClick={() => setTheme(isDark ? "light" : "dark")}>
              {isDark ? <MoonIcon /> : <SunIcon />}
              深色模式
              <Switch
                checked={isDark}
                onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                className="ml-auto"
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem id="tour-login">
            {loggedIn ? (
              <SidebarMenuButton onClick={logout}>
                <LogOutIcon />
                退出登录
              </SidebarMenuButton>
            ) : (
              <SidebarMenuButton onClick={() => router.push("/login")}>
                <LogInIcon />
                登录
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => setAboutOpen(true)}>
              <InfoIcon />
              关于
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>

    {aboutOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setAboutOpen(false)}>
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 w-full max-w-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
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
