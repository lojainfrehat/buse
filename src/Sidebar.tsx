import {
  Activity,
  Apple,
  Film,
  FolderOpen,
  Mic,
  PanelLeftClose,
  PanelRightClose,
  Plus,
  Puzzle,
  Search,
  Shield,
  Shirt,
  Sparkles,
  SquarePen,
  Target,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AppLang, GoalPlan, WorkspaceId } from "../types";
import { t } from "../utils/i18n";

export interface NavWorkspaceItem {
  id: WorkspaceId;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  icon: typeof SquarePen;
}

export const WORKSPACES: NavWorkspaceItem[] = [
  {
    id: "agent",
    titleAr: "محادثة جديدة",
    titleEn: "New Chat",
    subtitleAr: "المحادثة · الأهداف · الأدوات · البحث",
    subtitleEn: "Chat · Goals · Tool Builder · Research",
    icon: SquarePen,
  },
  {
    id: "smart-tools",
    titleAr: "أدوات Buse الذكية",
    titleEn: "Buse Smart Tools",
    subtitleAr: "خزانة · سفر · هدايا · طوارئ · سيرة ذاتية",
    subtitleEn: "Closet · Trips · Gifts · Panic · CV",
    icon: Sparkles,
  },
  {
    id: "media",
    titleAr: "استوديو الوسائط والفيديو",
    titleEn: "Media & 10s Video",
    subtitleAr: "التصاميم · فيديو 10 ثوانٍ · الصوت",
    subtitleEn: "Visuals · 10s Storyboard · Voice",
    icon: Film,
  },
  {
    id: "closet",
    titleAr: "خزانتي الذكية",
    titleEn: "Virtual Closet",
    subtitleAr: "المجسم · رفع الملابس · تنسيق الإطلالات",
    subtitleEn: "Mannequin · Wardrobe · Outfit Matcher",
    icon: Shirt,
  },
  {
    id: "podcast",
    titleAr: "استوديو البودكاست",
    titleEn: "Podcast Studio",
    subtitleAr: "حوارات متعددة الأصوات · علامة Buse AI",
    subtitleEn: "Multi-Host Audio · Buse AI Studio",
    icon: Mic,
  },
  {
    id: "nutrition",
    titleAr: "مخطط التغذية",
    titleEn: "Smart Nutrition",
    subtitleAr: "جدول الوجبات · المشتريات · تذكير الماء",
    subtitleEn: "Meal Plans · Smart Grocery · Reminders",
    icon: Apple,
  },
  {
    id: "library",
    titleAr: "المكتبة والمستندات",
    titleEn: "Library & Docs",
    subtitleAr: "تحليل PDF والملفات · الملاحظات المحفوظة",
    subtitleEn: "PDF & File Analyzer · Saved Notes",
    icon: FolderOpen,
  },
  {
    id: "automations",
    titleAr: "الإضافات والأتمتة",
    titleEn: "Connectors & Automations",
    subtitleAr: "الموصلات · صانع الألعاب · القوالب · الموجز",
    subtitleEn: "Connectors · Game Maker · Workflows · Feed",
    icon: Puzzle,
  },
  {
    id: "security",
    titleAr: "الذاكرة والأمان",
    titleEn: "Memory & Safety",
    subtitleAr: "الذاكرة الدائمة · بوابة الموافقات",
    subtitleEn: "Persistent Memory · Approval Gate",
    icon: Shield,
  },
];

interface SidebarProps {
  lang: AppLang;
  activeId: WorkspaceId;
  onSelect: (id: WorkspaceId) => void;
  onNewChat: () => void;
  onOpenGoals: () => void;
  goals: GoalPlan[];
  pendingApprovalsCount: number;
  unreadFeedCount: number;
  closetCount: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  lang,
  activeId,
  onSelect,
  onNewChat,
  onOpenGoals,
  goals,
  pendingApprovalsCount,
  unreadFeedCount,
  closetCount,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const borderClass = lang === "ar" ? "border-l" : "border-r";
  const CollapseIcon = lang === "ar" ? PanelRightClose : PanelLeftClose;

  const q = searchQuery.trim().toLowerCase();
  const filteredWorkspaces = q
    ? WORKSPACES.filter(
        (w) =>
          w.titleAr.toLowerCase().includes(q) ||
          w.titleEn.toLowerCase().includes(q) ||
          w.subtitleAr.toLowerCase().includes(q) ||
          w.subtitleEn.toLowerCase().includes(q)
      )
    : WORKSPACES;

  const filteredGoals = q
    ? goals.filter((g) => g.goalTitle.toLowerCase().includes(q))
    : goals;

  const navContent = (
    <div className="flex flex-col h-full bg-[#F9F9F9]">
      {/* Top Bar inside Sidebar: Wordmark + Search + Collapse */}
      <div className="px-4 h-14 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="font-display text-base font-bold tracking-tight text-[#09090B] hover:opacity-80 transition-opacity"
        >
          Buse AI
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={t(lang, "بحث في القوائم والأهداف", "Search workspaces and goals")}
            className={`p-2 rounded-lg transition-colors ${
              searchOpen
                ? "bg-zinc-200/70 text-[#09090B]"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
            }`}
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={t(lang, "طي القائمة الجانبية", "Collapse sidebar")}
            className="hidden lg:inline-flex p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60 transition-colors"
          >
            <CollapseIcon className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t(lang, "إغلاق القائمة", "Close menu")}
            className="lg:hidden p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60 transition-colors"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Expandable Search Input */}
      {searchOpen && (
        <div className="px-3 pb-2 shrink-0">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(lang, "ابحث في الأدوات أو الأهداف...", "Search tools or goals...")}
            autoFocus
            className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-1.5 text-xs text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
          />
        </div>
      )}

      {/* Main Scrollable Section */}
      <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col justify-between gap-6">
        {/* Primary Menu Items */}
        <nav className="space-y-0.5" aria-label={t(lang, "التنقل الرئيسي", "Main navigation")}>
          {filteredWorkspaces.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.id === activeId ||
              ((activeId === "business" || activeId === "feed") && item.id === "automations");

            let countLabel: number | null = null;
            if (item.id === "security" && pendingApprovalsCount > 0) {
              countLabel = pendingApprovalsCount;
            } else if (item.id === "automations" && unreadFeedCount > 0) {
              countLabel = unreadFeedCount;
            } else if (item.id === "closet" && closetCount > 0) {
              countLabel = closetCount;
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "agent") {
                    onNewChat();
                  } else {
                    onSelect(item.id);
                  }
                  onCloseMobile();
                }}
                className={`w-full ${
                  lang === "ar" ? "text-right" : "text-left"
                } flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                  isActive
                    ? "bg-zinc-200/75 text-[#09090B] font-semibold"
                    : "text-[#09090B]/85 hover:bg-zinc-100 font-medium"
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? "text-[#09090B]" : "text-[#52525B]"
                  }`}
                  strokeWidth={1.5}
                />
                <span className="flex-1 text-[13.5px] truncate">
                  {lang === "en" ? item.titleEn : item.titleAr}
                </span>
                {countLabel !== null && (
                  <span className="font-mono text-[11px] text-[#52525B] tabular-nums shrink-0">
                    {countLabel}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Section: Projects & Goals */}
        <div className="pt-4 border-t border-[#E5E5E5] space-y-2">
          <div className="px-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-[#52525B]">
              {t(lang, "المشاريع والأهداف", "Projects & Goals")}
            </span>
            <button
              type="button"
              onClick={() => {
                onOpenGoals();
                onCloseMobile();
              }}
              aria-label={t(lang, "إضافة هدف أو مشروع جديد", "Add new goal or project")}
              className="p-1 rounded-md text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>

          {filteredGoals.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                onOpenGoals();
                onCloseMobile();
              }}
              className={`w-full ${
                lang === "ar" ? "text-right" : "text-left"
              } px-3 py-2 rounded-lg text-xs text-[#52525B] hover:bg-zinc-100 hover:text-[#09090B] flex items-center gap-2 transition-colors`}
            >
              <Target className="w-4 h-4 shrink-0 text-[#52525B]" strokeWidth={1.5} />
              <span className="truncate">
                {t(lang, "أضف أول مشروع أو هدف...", "Create your first project...")}
              </span>
            </button>
          ) : (
            <div className="space-y-0.5">
              {filteredGoals.slice(0, 6).map((goal) => {
                const done = goal.steps.filter((s) => s.completed).length;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => {
                      onOpenGoals();
                      onCloseMobile();
                    }}
                    className={`w-full ${
                      lang === "ar" ? "text-right" : "text-left"
                    } px-3 py-1.5 rounded-lg text-xs text-[#09090B]/85 hover:bg-zinc-100 flex items-center justify-between gap-2 transition-colors`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Activity className="w-3.5 h-3.5 shrink-0 text-[#52525B]" strokeWidth={1.5} />
                      <span className="truncate">{goal.goalTitle}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#52525B] tabular-nums shrink-0">
                      {done}/{goal.steps.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      {!collapsed && (
        <aside
          className={`hidden lg:block w-68 shrink-0 ${borderClass} border-[#E5E5E5] bg-[#F9F9F9]`}
        >
          <div className="sticky top-0 h-screen overflow-hidden">{navContent}</div>
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#09090B]/30 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside
            className={`relative w-72 max-w-[85vw] h-full bg-[#F9F9F9] ${borderClass} border-[#E5E5E5] z-10 flex flex-col`}
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
