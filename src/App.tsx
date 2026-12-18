import { useEffect, useState } from "react";
import { Award, BellRing, ShieldCheck, Trash2, X } from "lucide-react";
import { Header } from "./components/Header";
import { ApiKeyModal } from "./components/ApiKeyModal";
import { PrivacySafetyModal } from "./components/PrivacySafetyModal";
import { Sidebar, WORKSPACES } from "./components/Sidebar";
import { AgentWorkspace, type AgentSubMode } from "./components/workspaces/AgentWorkspace";
import {
  ConnectorsAutomationsWorkspace,
  type HubSection,
} from "./components/workspaces/ConnectorsAutomationsWorkspace";
import type { BusinessSubTab } from "./components/workspaces/BusinessSocialWorkspace";
import { MediaDocsWorkspace } from "./components/workspaces/MediaDocsWorkspace";
import { NutritionWorkspace } from "./components/workspaces/NutritionWorkspace";
import { PodcastStudioWorkspace } from "./components/workspaces/PodcastStudioWorkspace";
import { SecurityMemoryWorkspace } from "./components/workspaces/SecurityMemoryWorkspace";
import { SmartToolsWorkspace } from "./components/workspaces/SmartToolsWorkspace";
import { VirtualClosetWorkspace } from "./components/workspaces/VirtualClosetWorkspace";
import type {
  AppLang,
  BodyProfile,
  BrandVoiceProfile,
  ClosetItem,
  ConnectorItem,
  FeedItem,
  GamificationState,
  GoalPlan,
  MealReminderConfig,
  MemoryItem,
  NutritionPlanResult,
  NutritionProfile,
  PendingApprovalItem,
  PodcastEpisode,
  SavedDocNote,
  SavedOutfit,
  VoicePersonaConfig,
  WorkflowDefinition,
  WorkspaceId,
} from "./types";
import { t } from "./utils/i18n";
import {
  DEFAULT_APPROVALS,
  DEFAULT_BODY_PROFILE,
  DEFAULT_CLOSET_ITEMS,
  DEFAULT_CONNECTORS,
  DEFAULT_FEED,
  DEFAULT_MEAL_REMINDERS,
  DEFAULT_MEMORIES,
  DEFAULT_NUTRITION_PROFILE,
  DEFAULT_VOICE_PERSONA,
  DEFAULT_WORKFLOWS,
  storage,
} from "./utils/storage";

export default function App() {
  const [lang, setLang] = useState<AppLang>(() => storage.getLang());
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>("agent");
  const [hubSection, setHubSection] = useState<HubSection>("automations");
  const [hubSectionNonce, setHubSectionNonce] = useState(0);
  const [businessTab, setBusinessTab] = useState<BusinessSubTab>("voice_cloner");
  const [businessTabNonce, setBusinessTabNonce] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [planTier, setPlanTier] = useState<"Free" | "Pro">("Free");
  const [newChatNonce, setNewChatNonce] = useState(0);
  const [agentInitialMode, setAgentInitialMode] = useState<AgentSubMode>("chat");
  const [modeRequestNonce, setModeRequestNonce] = useState(0);

  const [hasConsented, setHasConsented] = useState<boolean>(() => storage.getPrivacyConsent());
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [privacyRequireConsent, setPrivacyRequireConsent] = useState(false);
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);

  const [memories, setMemories] = useState<MemoryItem[]>(() => storage.getMemories());
  const [goals, setGoals] = useState<GoalPlan[]>(() => storage.getGoals());
  const [notes, setNotes] = useState<SavedDocNote[]>(() => storage.getNotes());
  const [connectors, setConnectors] = useState<ConnectorItem[]>(() => storage.getConnectors());
  const [feed, setFeed] = useState<FeedItem[]>(() => storage.getFeed());
  const [approvals, setApprovals] = useState<PendingApprovalItem[]>(() => storage.getApprovals());
  const [voicePersona, setVoicePersona] = useState<VoicePersonaConfig>(() =>
    storage.getVoicePersona()
  );
  const [brandVoice, setBrandVoice] = useState<BrandVoiceProfile | null>(() =>
    storage.getBrandVoice()
  );
  const [useBrandVoice, setUseBrandVoice] = useState<boolean>(() => storage.getUseBrandVoice());
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>(() => storage.getWorkflows());
  const [, setGamification] = useState<GamificationState>(() => storage.getGamification());
  const [xpToast, setXpToast] = useState<{ amount: number; reason: string } | null>(null);

  const [closetItems, setClosetItems] = useState<ClosetItem[]>(() => storage.getCloset());
  const [bodyProfile, setBodyProfile] = useState<BodyProfile>(() => storage.getBodyProfile());
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>(() => storage.getSavedOutfits());

  const [podcastEpisodes, setPodcastEpisodes] = useState<PodcastEpisode[]>(() =>
    storage.getPodcastEpisodes()
  );
  const [nutritionProfile, setNutritionProfile] = useState<NutritionProfile>(() =>
    storage.getNutritionProfile()
  );
  const [nutritionPlan, setNutritionPlan] = useState<NutritionPlanResult | null>(() =>
    storage.getNutritionPlan()
  );
  const [mealReminders, setMealReminders] = useState<MealReminderConfig>(() =>
    storage.getMealReminders()
  );
  const [reminderToast, setReminderToast] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    storage.setLang(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title =
      lang === "en" ? "Buse AI — Autonomous AI Agent" : "Buse AI — الوكيل الذكي المستقل";
  }, [lang]);

  function dispatchNutritionReminder(kind: "meal" | "water", label?: string) {
    const title =
      kind === "water"
        ? t(lang, "💧 تذكير شرب الماء — Buse AI", "💧 Hydration Reminder — Buse AI")
        : t(
            lang,
            `⏰ حان وقت ${label || "وجبتك الصحية"} من خطتك في Buse AI!`,
            `⏰ Time for your ${label || "healthy meal"} from your Buse AI plan!`
          );

    const summary =
      kind === "water"
        ? t(
            lang,
            "اشرب كوباً من الماء الآن للحفاظ على نشاطك وترطيب جسمك ضمن خطتك اليومية.",
            "Drink a glass of water now to stay energized and hit your daily hydration goal."
          )
        : t(
            lang,
            "تذكير مجدول من مخطط التغذية الذكي: حافظ على انتظام وجباتك المتوازنة دون تفويت.",
            "Scheduled reminder from Smart Nutritionist: enjoy your balanced meal on schedule."
          );

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification("Buse AI", { body: title });
      } catch {
        // Ignore browser notification restrictions inside sandboxed iframes
      }
    }

    setReminderToast({ title, body: summary });
    window.setTimeout(() => {
      setReminderToast((curr) => (curr?.title === title ? null : curr));
    }, 6500);

    const feedItem: FeedItem = {
      id: `feed-nutr-${Date.now()}`,
      category: "goal_reminder",
      title,
      summary,
      sourceLabel: "Smart Nutritionist",
      actionLabel: t(lang, "عرض خطة التغذية", "Open Nutrition Plan"),
      timestamp: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      isRead: false,
    };

    setFeed((prev) => {
      const next = [feedItem, ...prev].slice(0, 30);
      storage.setFeed(next);
      return next;
    });
  }

  useEffect(() => {
    if (!mealReminders.enabled) return;

    const timer = window.setInterval(() => {
      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      const slots: Array<{ key: string; time: string; labelAr: string; labelEn: string }> = [
        { key: "breakfast", time: mealReminders.breakfastTime, labelAr: "وجبة الإفطار الصحية", labelEn: "Healthy Breakfast" },
        { key: "lunch", time: mealReminders.lunchTime, labelAr: "وجبة الغداء الصحية", labelEn: "Healthy Lunch" },
        { key: "snack", time: mealReminders.snackTime, labelAr: "السناك الصحي", labelEn: "Healthy Snack" },
        { key: "dinner", time: mealReminders.dinnerTime, labelAr: "وجبة العشاء الصحية", labelEn: "Healthy Dinner" },
      ];

      let updatedReminders = mealReminders;
      let changed = false;

      for (const slot of slots) {
        const slotStamp = `${todayKey}:${slot.key}:${slot.time}`;
        if (slot.time === hhmm && !updatedReminders.sentSlotsToday.includes(slotStamp)) {
          dispatchNutritionReminder("meal", lang === "en" ? slot.labelEn : slot.labelAr);
          updatedReminders = {
            ...updatedReminders,
            sentSlotsToday: [...updatedReminders.sentSlotsToday.slice(-20), slotStamp],
          };
          changed = true;
        }
      }

      const intervalMs = Math.max(15, mealReminders.waterIntervalMinutes || 90) * 60 * 1000;
      const lastWater = updatedReminders.lastWaterPingAt || 0;
      if (lastWater > 0 && Date.now() - lastWater >= intervalMs) {
        dispatchNutritionReminder("water");
        updatedReminders = {
          ...updatedReminders,
          lastWaterPingAt: Date.now(),
        };
        changed = true;
      }

      if (changed) {
        setMealReminders(updatedReminders);
        storage.setMealReminders(updatedReminders);
      }
    }, 25000);

    return () => window.clearInterval(timer);
  }, [mealReminders, lang]);

  function handleSelectWorkspace(id: WorkspaceId) {
    if (id === "business") {
      setHubSection("connectors");
      setActiveWorkspace("automations");
    } else if (id === "feed") {
      setHubSection("feed");
      setActiveWorkspace("automations");
    } else if (id === "automations") {
      setHubSection("automations");
      setActiveWorkspace("automations");
    } else {
      setActiveWorkspace(id);
    }

    if (id === "closet" && !hasConsented) {
      setPrivacyRequireConsent(true);
      setPrivacyModalOpen(true);
    }
  }

  function handleNewChat() {
    setActiveWorkspace("agent");
    setNewChatNonce((n) => n + 1);
  }

  function handleOpenGoals() {
    setActiveWorkspace("agent");
    setAgentInitialMode("goals");
    setModeRequestNonce((n) => n + 1);
  }

  function handleOpenGameMaker() {
    setHubSection("connectors");
    setHubSectionNonce((n) => n + 1);
    setBusinessTab("spaces");
    setBusinessTabNonce((n) => n + 1);
    setActiveWorkspace("automations");
  }

  function handleAcceptConsent() {
    setHasConsented(true);
    storage.setPrivacyConsent(true);
    setPrivacyRequireConsent(false);
    setPrivacyModalOpen(false);
  }

  function handleOpenPrivacyModal(requireConsentFlag = false) {
    setPrivacyRequireConsent(requireConsentFlag && !hasConsented);
    setPrivacyModalOpen(true);
  }

  function handleWipeAllData() {
    storage.wipeAllUserData();
    setMemories(DEFAULT_MEMORIES);
    setGoals([]);
    setNotes([]);
    setConnectors(DEFAULT_CONNECTORS);
    setFeed(DEFAULT_FEED);
    setApprovals(DEFAULT_APPROVALS);
    setVoicePersona(DEFAULT_VOICE_PERSONA);
    setBrandVoice(null);
    setUseBrandVoice(false);
    setWorkflows(DEFAULT_WORKFLOWS);
    setClosetItems(DEFAULT_CLOSET_ITEMS);
    setBodyProfile(DEFAULT_BODY_PROFILE);
    setSavedOutfits([]);
    setPodcastEpisodes([]);
    setNutritionProfile(DEFAULT_NUTRITION_PROFILE);
    setNutritionPlan(null);
    setMealReminders(DEFAULT_MEAL_REMINDERS);
    setHasConsented(false);
    setGamification(storage.getGamification());
  }

  function handleToggleLang() {
    setLang((prev) => (prev === "ar" ? "en" : "ar"));
  }

  function handleAwardXp(amount: number, reason: string) {
    setGamification((prev) => {
      const next: GamificationState = {
        ...prev,
        xp: prev.xp + amount,
        actionsCompleted: prev.actionsCompleted + 1,
      };
      storage.setGamification(next);
      return next;
    });
    setXpToast({ amount, reason });
    setTimeout(() => {
      setXpToast((curr) => (curr?.reason === reason ? null : curr));
    }, 2600);
  }

  function handleSaveMemories(items: MemoryItem[]) {
    setMemories(items);
    storage.setMemories(items);
  }

  function handleSaveGoals(items: GoalPlan[]) {
    setGoals(items);
    storage.setGoals(items);
  }

  function handleSaveNotes(items: SavedDocNote[]) {
    setNotes(items);
    storage.setNotes(items);
  }

  function handleToggleConnector(id: string) {
    const updated = connectors.map((c) =>
      c.id === id
        ? {
            ...c,
            connected: !c.connected,
            lastSync: !c.connected
              ? t(lang, "متصل الآن", "Connected now")
              : t(lang, "غير متصل", "Disconnected"),
          }
        : c
    );
    setConnectors(updated);
    storage.setConnectors(updated);
  }

  function handleSaveFeed(items: FeedItem[]) {
    setFeed(items);
    storage.setFeed(items);
  }

  function handleSaveVoicePersona(cfg: VoicePersonaConfig) {
    setVoicePersona(cfg);
    storage.setVoicePersona(cfg);
  }

  function handleSaveBrandVoice(profile: BrandVoiceProfile) {
    setBrandVoice(profile);
    storage.setBrandVoice(profile);
    setUseBrandVoice(true);
    storage.setUseBrandVoice(true);
  }

  function handleToggleBrandVoice() {
    setUseBrandVoice((prev) => {
      const next = !prev;
      storage.setUseBrandVoice(next);
      return next;
    });
  }

  function handleSaveWorkflows(items: WorkflowDefinition[]) {
    setWorkflows(items);
    storage.setWorkflows(items);
  }

  function handleSaveCloset(items: ClosetItem[]) {
    setClosetItems(items);
    storage.setCloset(items);
  }

  function handleSaveBodyProfile(profile: BodyProfile) {
    setBodyProfile(profile);
    storage.setBodyProfile(profile);
  }

  function handleSaveOutfits(outfits: SavedOutfit[]) {
    setSavedOutfits(outfits);
    storage.setSavedOutfits(outfits);
  }

  function handleSavePodcastEpisodes(episodes: PodcastEpisode[]) {
    setPodcastEpisodes(episodes);
    storage.setPodcastEpisodes(episodes);
  }

  function handleSaveNutritionProfile(profile: NutritionProfile) {
    setNutritionProfile(profile);
    storage.setNutritionProfile(profile);
  }

  function handleSaveNutritionPlan(plan: NutritionPlanResult | null) {
    setNutritionPlan(plan);
    storage.setNutritionPlan(plan);
  }

  function handleSaveMealReminders(cfg: MealReminderConfig) {
    setMealReminders(cfg);
    storage.setMealReminders(cfg);
  }

  function handleAddApproval(item: Omit<PendingApprovalItem, "id" | "status" | "createdAt">) {
    const next: PendingApprovalItem = {
      ...item,
      id: `appr-${Date.now()}`,
      status: "pending",
      createdAt: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    const updated = [next, ...approvals];
    setApprovals(updated);
    storage.setApprovals(updated);
  }

  function handleResolveApproval(id: string, decision: "approved" | "rejected") {
    const updatedApprovals = approvals.map((a) =>
      a.id === id
        ? {
            ...a,
            status: decision,
            resolvedAt: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          }
        : a
    );
    setApprovals(updatedApprovals);
    storage.setApprovals(updatedApprovals);
  }

  const activeMeta = WORKSPACES.find((w) => w.id === activeWorkspace) ?? WORKSPACES[0];
  const activeTitle = lang === "en" ? activeMeta.titleEn : activeMeta.titleAr;
  const activeSubtitle = lang === "en" ? activeMeta.subtitleEn : activeMeta.subtitleAr;
  const pendingApprovalsCount = approvals.filter((a) => a.status === "pending").length;
  const unreadFeedCount = feed.filter((f) => !f.isRead).length;

  return (
    <div className="min-h-screen bg-white text-[#09090B] flex">
      <Sidebar
        lang={lang}
        activeId={activeWorkspace}
        onSelect={handleSelectWorkspace}
        onNewChat={handleNewChat}
        onOpenGoals={handleOpenGoals}
        goals={goals}
        pendingApprovalsCount={pendingApprovalsCount}
        unreadFeedCount={unreadFeedCount}
        closetCount={closetItems.length}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col justify-between bg-white">
        <Header
          lang={lang}
          onToggleLang={handleToggleLang}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onExpandSidebar={() => setSidebarCollapsed(false)}
          onOpenPrivacy={() => handleOpenPrivacyModal(false)}
          onOpenApiKey={() => setApiKeyModalOpen(true)}
          planTier={planTier}
          onTogglePlanTier={() => setPlanTier((p) => (p === "Free" ? "Pro" : "Free"))}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
          {activeWorkspace !== "agent" && (
            <div className="mb-6">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#09090B]">
                {activeTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#52525B] mt-1">{activeSubtitle}</p>
            </div>
          )}

          {activeWorkspace === "agent" && (
            <AgentWorkspace
              lang={lang}
              memories={memories}
              connectors={connectors}
              goals={goals}
              onSaveGoals={handleSaveGoals}
              onAddApproval={handleAddApproval}
              onNavigate={handleSelectWorkspace}
              onOpenGameMaker={handleOpenGameMaker}
              brandVoice={brandVoice}
              useBrandVoice={useBrandVoice}
              onToggleBrandVoice={handleToggleBrandVoice}
              onAwardXp={handleAwardXp}
              newChatNonce={newChatNonce}
              initialMode={agentInitialMode}
              modeRequestNonce={modeRequestNonce}
            />
          )}

          {activeWorkspace === "smart-tools" && <SmartToolsWorkspace lang={lang} />}

          {activeWorkspace === "media" && (
            <MediaDocsWorkspace
              lang={lang}
              scope="media"
              memories={memories}
              notes={notes}
              onSaveNotes={handleSaveNotes}
              voicePersona={voicePersona}
              onSaveVoicePersona={handleSaveVoicePersona}
            />
          )}

          {activeWorkspace === "library" && (
            <MediaDocsWorkspace
              lang={lang}
              scope="library"
              memories={memories}
              notes={notes}
              onSaveNotes={handleSaveNotes}
              voicePersona={voicePersona}
              onSaveVoicePersona={handleSaveVoicePersona}
            />
          )}

          {(activeWorkspace === "automations" ||
            activeWorkspace === "business" ||
            activeWorkspace === "feed") && (
            <ConnectorsAutomationsWorkspace
              lang={lang}
              initialSection={hubSection}
              sectionNonce={hubSectionNonce}
              initialBusinessTab={businessTab}
              businessTabNonce={businessTabNonce}
              memories={memories}
              goals={goals}
              workflows={workflows}
              onSaveWorkflows={handleSaveWorkflows}
              connectors={connectors}
              onToggleConnector={handleToggleConnector}
              feed={feed}
              onSaveFeed={handleSaveFeed}
              brandVoice={brandVoice}
              onSaveBrandVoice={handleSaveBrandVoice}
              useBrandVoice={useBrandVoice}
              onToggleBrandVoice={handleToggleBrandVoice}
              onAddApproval={handleAddApproval}
              onAwardXp={handleAwardXp}
              onNavigate={handleSelectWorkspace}
            />
          )}

          {activeWorkspace === "closet" && (
            <VirtualClosetWorkspace
              lang={lang}
              memories={memories}
              closetItems={closetItems}
              onSaveCloset={handleSaveCloset}
              bodyProfile={bodyProfile}
              onSaveBodyProfile={handleSaveBodyProfile}
              savedOutfits={savedOutfits}
              onSaveOutfits={handleSaveOutfits}
              onAwardXp={handleAwardXp}
              hasConsented={hasConsented}
              onRequestConsent={() => handleOpenPrivacyModal(true)}
            />
          )}

          {activeWorkspace === "podcast" && (
            <PodcastStudioWorkspace
              lang={lang}
              memories={memories}
              episodes={podcastEpisodes}
              onSaveEpisodes={handleSavePodcastEpisodes}
              brandVoice={brandVoice}
              useBrandVoice={useBrandVoice}
              onAwardXp={handleAwardXp}
            />
          )}

          {activeWorkspace === "nutrition" && (
            <NutritionWorkspace
              lang={lang}
              memories={memories}
              profile={nutritionProfile}
              onSaveProfile={handleSaveNutritionProfile}
              plan={nutritionPlan}
              onSavePlan={handleSaveNutritionPlan}
              reminders={mealReminders}
              onSaveReminders={handleSaveMealReminders}
              onTriggerReminderNow={dispatchNutritionReminder}
              onAwardXp={handleAwardXp}
            />
          )}

          {activeWorkspace === "security" && (
            <SecurityMemoryWorkspace
              lang={lang}
              memories={memories}
              onSaveMemories={handleSaveMemories}
              approvals={approvals}
              onResolveApproval={handleResolveApproval}
              onAddApproval={handleAddApproval}
            />
          )}
        </main>

        {/* Quiet Legal & Privacy Footer */}
        <footer className="border-t border-[#E5E5E5] bg-white px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4 text-xs text-[#52525B]">
          <span>
            {t(
              lang,
              "Buse AI · صورك وبياناتك خاصة ومحمية داخل جلسة متصفحك فقط",
              "Buse AI · Your photos and data are processed privately in your browser session"
            )}
          </span>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleOpenPrivacyModal(false)}
              className="flex items-center gap-1.5 text-[#52525B] hover:text-[#09090B] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={1.5} />
              <span>{t(lang, "سياسة الخصوصية والأمان", "Privacy & Safety Policy")}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenPrivacyModal(false)}
              className="flex items-center gap-1.5 text-[#52525B] hover:text-[#09090B] font-medium transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{t(lang, "مسح بياناتي وصوري فوراً", "Wipe My Data")}</span>
            </button>
          </div>
        </footer>
      </div>

      {/* Privacy Policy, Terms & Wipe Data Modal */}
      <PrivacySafetyModal
        lang={lang}
        open={privacyModalOpen}
        requireConsent={privacyRequireConsent}
        hasConsented={hasConsented}
        onAcceptConsent={handleAcceptConsent}
        onClose={() => setPrivacyModalOpen(false)}
        onWipeAllData={handleWipeAllData}
      />

      {/* Groq API Key Modal */}
      <ApiKeyModal
        lang={lang}
        open={apiKeyModalOpen}
        onClose={() => setApiKeyModalOpen(false)}
      />

      {/* Meal & Hydration Reminder Toast */}
      {reminderToast && (
        <div className="fixed bottom-16 left-5 z-50 max-w-sm px-4 py-3 rounded-xl border border-[#09090B] bg-white space-y-1.5 text-xs text-[#09090B]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#09090B]">
              <BellRing className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{reminderToast.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setReminderToast(null)}
              aria-label={t(lang, "إغلاق التنبيه", "Close alert")}
              className="text-[#52525B] hover:text-[#09090B]"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
          <p className="text-[#52525B] leading-relaxed">{reminderToast.body}</p>
        </div>
      )}

      {/* XP Reward Toast */}
      {xpToast && (
        <div className="fixed bottom-5 left-5 z-50 px-4 py-2.5 rounded-xl bg-[#09090B] text-white flex items-center gap-2.5 text-xs">
          <Award className="w-4 h-4 text-white shrink-0" strokeWidth={1.5} />
          <span className="font-mono font-bold text-white tabular-nums">
            +{xpToast.amount} XP
          </span>
          <span className="text-zinc-300">{xpToast.reason}</span>
        </div>
      )}
    </div>
  );
}
