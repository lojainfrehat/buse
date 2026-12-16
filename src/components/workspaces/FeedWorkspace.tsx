import { useState } from "react";
import {
  Activity,
  Bell,
  CheckCheck,
  Loader2,
  Radar,
  Tag,
  Target,
  TrendingUp,
} from "lucide-react";
import type {
  AppLang,
  ConnectorItem,
  FeedItem,
  GoalPlan,
  MemoryItem,
  WorkspaceId,
} from "../../types";
import { postGemini } from "../../utils/api";
import { localizeFeedItem, t } from "../../utils/i18n";

interface FeedWorkspaceProps {
  lang: AppLang;
  feed: FeedItem[];
  onSaveFeed: (items: FeedItem[]) => void;
  memories: MemoryItem[];
  goals: GoalPlan[];
  connectors: ConnectorItem[];
  onNavigate: (ws: WorkspaceId) => void;
}

const CATEGORY_LABELS: Record<FeedItem["category"], { ar: string; en: string }> = {
  price_drop: { ar: "هبوط الأسعار", en: "Price Drops" },
  goal_reminder: { ar: "تذكيرات الأهداف", en: "Goal Reminders" },
  trend_summary: { ar: "ملخصات الترند", en: "Trend Summaries" },
  automation_alert: { ar: "تنبيهات الأتمتة", en: "Automation Alerts" },
};

export function FeedWorkspace({
  lang,
  feed,
  onSaveFeed,
  memories,
  goals,
  connectors,
  onNavigate,
}: FeedWorkspaceProps) {
  const [filter, setFilter] = useState<"all" | FeedItem["category"]>("all");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  async function handleRunBackgroundScan() {
    if (scanning) return;

    setScanError(null);
    setScanning(true);
    try {
      const res = await postGemini<{
        items: Array<{
          category: FeedItem["category"];
          title: string;
          summary: string;
          sourceLabel: string;
          actionLabel: string;
        }>;
      }>("/api/gemini/feed-scan", {
        lang,
        memories,
        activeGoals: goals.map((g) => g.goalTitle),
        connectors: connectors.filter((c) => c.connected).map((c) => c.name),
      });

      const newItems: FeedItem[] = res.items.map((item, idx) => ({
        ...item,
        id: `feed-${Date.now()}-${idx}`,
        timestamp: t(lang, "الآن · فحص فوري", "Just now · Live scan"),
        isRead: false,
      }));

      onSaveFeed([...newItems, ...feed]);
    } catch (err) {
      setScanError((err as Error).message);
    } finally {
      setScanning(false);
    }
  }

  function markAllRead() {
    onSaveFeed(feed.map((f) => ({ ...f, isRead: true })));
  }

  function handleItemAction(item: FeedItem) {
    onSaveFeed(feed.map((f) => (f.id === item.id ? { ...f, isRead: true } : f)));
    if (item.sourceLabel === "Smart Nutritionist") onNavigate("nutrition");
    else if (item.category === "price_drop") onNavigate("agent");
    else if (item.category === "goal_reminder") onNavigate("agent");
    else if (item.category === "trend_summary") onNavigate("business");
    else onNavigate("agent");
  }

  function getCategoryIcon(cat: FeedItem["category"]) {
    switch (cat) {
      case "price_drop":
        return <Tag className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
      case "goal_reminder":
        return <Target className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
      case "trend_summary":
        return <TrendingUp className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
      case "automation_alert":
        return <Bell className="w-4 h-4 text-[#52525B]" strokeWidth={1.5} />;
    }
  }

  const visibleItems =
    filter === "all" ? feed : feed.filter((item) => item.category === filter);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#09090B]">
            {t(lang, "موجز الخلفية الشخصي (The Feed 24/7)", "Personal Background Feed (24/7)")}
          </h2>
          <p className="text-xs text-[#52525B] mt-1">
            {t(
              lang,
              "تنبيهات تلقائية تراقب الأسعار، تتابع أهدافك، وتلخص التوجهات بناءً على ذاكرتك وتطبيقاتك المربوطة.",
              "Automated alerts monitoring prices, tracking your goals, and summarizing trends based on your memory and connected apps."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={markAllRead}
            className="px-4 py-2 rounded-xl border border-[#E4E4E7] bg-white hover:bg-zinc-100 text-xs font-medium text-[#09090B] flex items-center gap-1.5 transition-colors"
          >
            <CheckCheck className="w-4 h-4" strokeWidth={1.5} />
            <span>{t(lang, "تحديد الكل كمقروء", "Mark All as Read")}</span>
          </button>

          <button
            type="button"
            onClick={handleRunBackgroundScan}
            disabled={scanning}
            className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {scanning ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Radar className="w-4 h-4" strokeWidth={1.5} />
            )}
            <span>{t(lang, "تشغيل فحص فوري في الخلفية", "Run Live Background Scan")}</span>
          </button>
        </div>
      </div>

      {scanError && (
        <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs font-medium text-[#09090B]">
          {scanError}
        </div>
      )}

      {/* Filter Segmented Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            filter === "all" ? "bg-[#09090B] text-white" : "text-[#52525B] hover:text-[#09090B]"
          }`}
        >
          {t(lang, `الكل (${feed.length})`, `All (${feed.length})`)}
        </button>
        {(Object.keys(CATEGORY_LABELS) as Array<FeedItem["category"]>).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filter === cat ? "bg-[#09090B] text-white" : "text-[#52525B] hover:text-[#09090B]"
            }`}
          >
            {lang === "en" ? CATEGORY_LABELS[cat].en : CATEGORY_LABELS[cat].ar}
          </button>
        ))}
      </div>

      {/* Feed Stream */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-10 text-center space-y-2">
          <Activity className="w-6 h-6 text-[#52525B] mx-auto" strokeWidth={1.5} />
          <p className="text-sm text-[#09090B]">
            {t(lang, "لا توجد تنبيهات ضمن هذا التصنيف حالياً", "No alerts in this category yet")}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-2xl bg-white overflow-hidden">
          {visibleItems.map((rawItem) => {
            const item = localizeFeedItem(rawItem, lang);
            return (
              <div
                key={item.id}
                className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  item.isRead ? "bg-white" : "bg-[#F8FAFC]"
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                    {getCategoryIcon(item.category)}
                    <span className="text-[#09090B] font-medium">
                      {lang === "en"
                        ? CATEGORY_LABELS[item.category].en
                        : CATEGORY_LABELS[item.category].ar}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.sourceLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.timestamp}</span>
                    {!item.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#09090B] font-semibold">
                          {t(lang, "جديد", "New")}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-display text-sm font-bold text-[#09090B]">{item.title}</h3>
                  <p className="text-xs text-[#52525B] leading-relaxed max-w-3xl">
                    {item.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleItemAction(rawItem)}
                  className="px-4 py-2 rounded-xl border border-[#E4E4E7] bg-white hover:bg-[#09090B] hover:text-white hover:border-[#09090B] text-xs font-medium text-[#09090B] whitespace-nowrap shrink-0 transition-colors"
                >
                  {item.actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
