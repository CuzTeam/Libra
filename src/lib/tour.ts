import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const TOUR_DONE_KEY = "libra_tour_done";

export function startTour(openSidebar?: () => void) {
  const isMobile = window.innerWidth < 768;

  const d = driver({
    showProgress: true,
    animate: true,
    overlayColor: "rgba(0, 0, 0, 0.6)",
    stagePadding: 8,
    stageRadius: 8,
    popoverClass: "libra-tour-popover",
    nextBtnText: "下一步",
    prevBtnText: "上一步",
    doneBtnText: "完成",
    progressText: "{{current}} / {{total}}",
    onDestroyed: () => {
      localStorage.setItem(TOUR_DONE_KEY, "1");
    },
    onHighlightStarted: (element) => {
      if (isMobile && element?.id?.startsWith("tour-") && element.id !== "tour-content") {
        openSidebar?.();
      }
    },
    steps: [
      {
        element: "#tour-subjects",
        popover: {
          title: "教材筛选",
          description: "选择学科和年级来筛选教材，点击展开子分类",
          side: "right",
          align: "start",
        },
      },
      {
        element: "#tour-content",
        popover: {
          title: "教材列表",
          description: "点击教材卡片查看详情，登录后可下载教材",
          side: "left",
          align: "center",
        },
      },
      {
        element: "#tour-login",
        popover: {
          title: "登录账号",
          description: "前往登录页面，登录后可下载 PDF 教材",
          side: "right",
          align: "center",
        },
      },
      {
        element: "#tour-theme",
        popover: {
          title: "主题切换",
          description: "切换深色/浅色主题，保护你的眼睛",
          side: "right",
          align: "center",
        },
      },
    ],
  });

  if (isMobile) openSidebar?.();
  d.drive();
}

export function startTourIfNew(openSidebar?: () => void) {
  if (typeof window === "undefined") return;
  if (localStorage.getItem(TOUR_DONE_KEY)) return;
  setTimeout(() => startTour(openSidebar), 500);
}
