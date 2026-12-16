import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Check,
  CheckSquare,
  Clapperboard,
  Code2,
  Copy,
  Eye,
  Feather,
  Gamepad2,
  Layout,
  Loader2,
  Maximize2,
  Minimize2,
  Plug,
  Square,
} from "lucide-react";
import type {
  AppLang,
  BrandVoiceProfile,
  ConnectorItem,
  MemoryItem,
} from "../../types";
import { postGemini } from "../../utils/api";
import { localizeConnector, t } from "../../utils/i18n";

export type BusinessSubTab = "voice_cloner" | "connectors" | "reel" | "ads" | "spaces";

interface ReelOutput {
  reelTitle: string;
  hook: string;
  bodySections: Array<{
    timing: string;
    spokenLine: string;
    visualAction: string;
  }>;
  cta: string;
  shoppingAndTasks: Array<{
    item: string;
    category: "مشتريات" | "معدات" | "مهمة تنفيذية";
    estimatedCost: string;
    checked?: boolean;
  }>;
}

interface MetaAdsOutput {
  healthStatus: "ممتاز" | "جيد يحتاج تحسين" | "حرج يحتاج تدخل";
  cpaCalculated: string;
  diagnosisSummary: string;
  recommendations: Array<{
    area: string;
    action: string;
    expectedImpact: string;
  }>;
  abTestIdeas: string[];
}

interface BusinessSocialWorkspaceProps {
  lang: AppLang;
  initialTab?: BusinessSubTab;
  tabNonce?: number;
  memories: MemoryItem[];
  connectors: ConnectorItem[];
  onToggleConnector: (id: string) => void;
  brandVoice: BrandVoiceProfile | null;
  onSaveBrandVoice: (profile: BrandVoiceProfile) => void;
  useBrandVoice: boolean;
  onToggleBrandVoice: () => void;
  onAwardXp: (amount: number, reason: string) => void;
}

export function BusinessSocialWorkspace({
  lang,
  initialTab = "voice_cloner",
  tabNonce = 0,
  memories,
  connectors,
  onToggleConnector,
  brandVoice,
  onSaveBrandVoice,
  useBrandVoice,
  onToggleBrandVoice,
  onAwardXp,
}: BusinessSocialWorkspaceProps) {
  const [tab, setTab] = useState<BusinessSubTab>(initialTab);

  useEffect(() => {
    if (tabNonce > 0) {
      setTab(initialTab);
    }
  }, [tabNonce, initialTab]);

  // Voice & Tone Cloner
  const [brandNameInput, setBrandNameInput] = useState(brandVoice?.profileName || "");
  const [voiceSamples, setVoiceSamples] = useState(brandVoice?.samplesPreview || "");
  const [cloningLoading, setCloningLoading] = useState(false);
  const [cloningError, setCloningError] = useState<string | null>(null);

  // Reel Converter
  const [reelInput, setReelInput] = useState("");
  const [reelLoading, setReelLoading] = useState(false);
  const [reelError, setReelError] = useState<string | null>(null);
  const [reelOutput, setReelOutput] = useState<ReelOutput | null>(null);

  // Meta Ads Analyzer
  const [campaignName, setCampaignName] = useState(() =>
    t(lang, "حملة إطلاق المجموعة الجديدة", "New Collection Launch Campaign")
  );
  const [spend, setSpend] = useState("450");
  const [ctr, setCtr] = useState("1.85");
  const [cpc, setCpc] = useState("0.42");
  const [conversions, setConversions] = useState("28");
  const [adsLoading, setAdsLoading] = useState(false);
  const [adsError, setAdsError] = useState<string | null>(null);
  const [adsResult, setAdsResult] = useState<MetaAdsOutput | null>(null);

  // Spaces Builder & Instant AI Game Maker
  const [spacePrompt, setSpacePrompt] = useState("");
  const [spaceMode, setSpaceMode] = useState<"auto" | "game" | "ui">("auto");
  const [spaceLoading, setSpaceLoading] = useState(false);
  const [spaceError, setSpaceError] = useState<string | null>(null);
  const [spaceOutput, setSpaceOutput] = useState<{
    spaceTitle: string;
    notes: string;
    htmlCode: string;
    isGame?: boolean;
  } | null>(null);
  const [spaceViewMode, setSpaceViewMode] = useState<"preview" | "code">("preview");
  const [copiedCode, setCopiedCode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleFsChange() {
      const active = document.fullscreenElement === previewContainerRef.current;
      setIsFullscreen(active);
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  async function togglePreviewFullscreen() {
    if (isFullscreen || fallbackFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exitFullscreen restriction
        }
      }
      setIsFullscreen(false);
      setFallbackFullscreen(false);
      return;
    }

    const el = previewContainerRef.current;
    if (el && el.requestFullscreen) {
      try {
        await el.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // Fall back to fixed viewport overlay when embedded iframe blocks browser fullscreen
      }
    }
    setFallbackFullscreen(true);
  }

  async function handleCloneVoice() {
    if (!voiceSamples.trim() || cloningLoading) return;
    setCloningError(null);
    setCloningLoading(true);
    try {
      const res = await postGemini<Omit<BrandVoiceProfile, "samplesPreview" | "updatedAt">>(
        "/api/gemini/clone-voice",
        {
          samples: voiceSamples.trim(),
          brandName: brandNameInput.trim() || undefined,
          lang,
        }
      );
      onSaveBrandVoice({
        ...res,
        samplesPreview: voiceSamples.trim(),
        updatedAt: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
      onAwardXp(30, t(lang, "استنساخ بصمة الأسلوب", "Cloned brand voice"));
    } catch (err) {
      setCloningError((err as Error).message);
    } finally {
      setCloningLoading(false);
    }
  }

  async function handleConvertReel() {
    if (!reelInput.trim() || reelLoading) return;

    setReelError(null);
    setReelLoading(true);
    try {
      const res = await postGemini<ReelOutput>("/api/gemini/reel-converter", {
        transcript: reelInput.trim(),
        memories,
        brandVoiceDirective:
          useBrandVoice && brandVoice ? brandVoice.systemDirective : undefined,
      });
      res.shoppingAndTasks = res.shoppingAndTasks.map((tItem) => ({ ...tItem, checked: false }));
      setReelOutput(res);
      onAwardXp(20, t(lang, "تحويل ريل إلى سيناريو", "Converted Reel to script"));
    } catch (err) {
      setReelError((err as Error).message);
    } finally {
      setReelLoading(false);
    }
  }

  function toggleShoppingTask(idx: number) {
    if (!reelOutput) return;
    setReelOutput({
      ...reelOutput,
      shoppingAndTasks: reelOutput.shoppingAndTasks.map((item, i) =>
        i === idx ? { ...item, checked: !item.checked } : item
      ),
    });
  }

  async function handleAnalyzeAds() {
    if (adsLoading) return;

    setAdsError(null);
    setAdsLoading(true);
    try {
      const res = await postGemini<MetaAdsOutput>("/api/gemini/meta-ads", {
        campaignName,
        spend: Number(spend) || 0,
        ctr: Number(ctr) || 0,
        cpc: Number(cpc) || 0,
        conversions: Number(conversions) || 0,
        memories,
      });
      setAdsResult(res);
    } catch (err) {
      setAdsError((err as Error).message);
    } finally {
      setAdsLoading(false);
    }
  }

  async function handleBuildSpace(overridePrompt?: string, overrideMode?: "auto" | "game" | "ui") {
    const activePrompt = (overridePrompt ?? spacePrompt).trim();
    const activeMode = overrideMode ?? spaceMode;
    if (!activePrompt || spaceLoading) return;

    if (overridePrompt) setSpacePrompt(overridePrompt);
    if (overrideMode) setSpaceMode(overrideMode);

    setSpaceError(null);
    setSpaceLoading(true);
    try {
      const res = await postGemini<{
        spaceTitle: string;
        notes: string;
        htmlCode: string;
        isGame?: boolean;
      }>("/api/gemini/spaces-builder", {
        prompt: activePrompt,
        mode: activeMode,
        memories,
        lang,
      });
      setSpaceOutput(res);
      setSpaceViewMode("preview");
      if (res.isGame) {
        onAwardXp(35, t(lang, "توليد لعبة HTML5 احترافية", "Built AAA HTML5 game"));
      }
    } catch (err) {
      setSpaceError((err as Error).message);
    } finally {
      setSpaceLoading(false);
    }
  }

  const connectedCount = connectors.filter((c) => c.connected).length;

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
        <button
          type="button"
          onClick={() => setTab("voice_cloner")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            tab === "voice_cloner"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Feather className="w-4 h-4" />
          <span>{t(lang, "استنساخ الأسلوب والهوية", "Voice & Tone Cloner")}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("connectors")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            tab === "connectors"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Plug className="w-4 h-4" />
          <span>
            {t(
              lang,
              `الموصلات (${connectedCount}/${connectors.length})`,
              `Connectors (${connectedCount}/${connectors.length})`
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("reel")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            tab === "reel"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Clapperboard className="w-4 h-4" />
          <span>{t(lang, "محول الريلز وقائمة المهام", "Reel Script & Tasks")}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("ads")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            tab === "ads"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>{t(lang, "محلل إعلانات ميتا", "Meta Ads Analyzer")}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("spaces")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            tab === "spaces"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Gamepad2 className="w-4 h-4" />
          <span>{t(lang, "صانع الألعاب والواجهات (Game Maker)", "AI Game Maker & Spaces")}</span>
        </button>
      </div>

      {/* 0. Brand & Persona Voice Cloner */}
      {tab === "voice_cloner" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "استنساخ الأسلوب والهوية (Voice & Tone Cloner)", "Brand & Persona Voice Cloner")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "الصق مثالاً أو مثالين من كتاباتك (تغريدات، رسائل بريد، أو كابشن) ليحلل Buse AI نبرتك ومفرداتك ويحفظ بصمتك الخاصة.",
                  "Paste 1-2 samples of your writing (tweets, emails, or captions) to extract your exact tone, vocabulary, and brand voice."
                )}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#09090B] font-medium mb-1">
                  {t(lang, "اسم الهوية أو العلامة", "Brand or Persona Name")}
                </label>
                <input
                  type="text"
                  value={brandNameInput}
                  onChange={(e) => setBrandNameInput(e.target.value)}
                  placeholder={t(lang, "مثال: أسلوبي الشخصي — أحمد", "e.g., My Founder Voice")}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-4 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#09090B] font-medium mb-1">
                  {t(lang, "عينات من كتاباتك", "Your Writing Samples")}
                </label>
                <textarea
                  rows={5}
                  value={voiceSamples}
                  onChange={(e) => setVoiceSamples(e.target.value)}
                  placeholder={t(
                    lang,
                    "الصق هنا مثالين من تغريداتك أو منشوراتك أو رسائلك...",
                    "Paste 1-2 real examples of your posts, emails, or captions..."
                  )}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-4 py-3 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <button
                type="button"
                onClick={handleCloneVoice}
                disabled={cloningLoading || !voiceSamples.trim()}
                className="w-full py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {cloningLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Feather className="w-4 h-4" />
                )}
                <span>{t(lang, "تحليل واستنساخ أسلوبي", "Analyze & Clone My Voice")}</span>
              </button>

              {cloningError && (
                <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                  {cloningError}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-sm font-bold text-[#09090B]">
                {t(lang, "ملف الهوية الصوتية المحفوظ", "Saved Brand Voice Profile")}
              </h3>
              {brandVoice && (
                <button
                  type="button"
                  onClick={onToggleBrandVoice}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                    useBrandVoice
                      ? "border-[#09090B] bg-[#09090B] text-white"
                      : "border-[#E4E4E7] bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                  }`}
                >
                  {useBrandVoice
                    ? t(lang, "مفعّل: اكتب بأسلوبي الخاص ✓", "Active: My Brand Voice ✓")
                    : t(lang, "تفعيل: اكتب بأسلوبي الخاص", "Enable: Write in My Voice")}
                </button>
              )}
            </div>

            {!brandVoice ? (
              <div className="p-8 rounded-xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] text-center text-xs text-[#52525B]">
                {t(
                  lang,
                  "لم تقم باستنساخ أسلوبك بعد. الصق عيناتك ثم اضغط «تحليل واستنساخ أسلوبي».",
                  "No voice profile cloned yet. Paste your samples to generate your Brand Voice Profile."
                )}
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                  <div className="text-[#52525B] mb-1">{brandVoice.profileName}</div>
                  <p className="text-[#09090B] leading-relaxed">{brandVoice.toneSummary}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] space-y-1.5">
                  <div className="text-[#09090B] font-semibold">
                    {t(lang, "سمات المفردات والأسلوب", "Vocabulary & Style Traits")}
                  </div>
                  <ul className="list-disc list-inside text-[#52525B] space-y-1">
                    {brandVoice.vocabularyTraits.map((tr, i) => (
                      <li key={i}>{tr}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] space-y-1">
                  <div className="text-[#09090B] font-semibold">
                    {t(lang, "بنية الجمل والإيقاع", "Sentence Rhythm")}
                  </div>
                  <p className="text-[#52525B]">{brandVoice.sentenceStructure}</p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 1. Connectors Panel */}
      {tab === "connectors" && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "مركز ربط التطبيقات والموصلات", "App Connectors & Integrations Hub")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "فعّل أو عطّل ربط حساباتك وتطبيقات الأعمال ليتمكن الوكيل المستقل من تضمينها في تحليلاته وسير العمل.",
                  "Enable or disable connected business accounts so the autonomous agent can reference them across workflows."
                )}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#09090B] tabular-nums">
              {t(
                lang,
                `${connectedCount} تطبيقات نشطة من أصل ${connectors.length}`,
                `${connectedCount} active of ${connectors.length} apps`
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {connectors.map((rawConn) => {
              const conn = localizeConnector(rawConn, lang);
              return (
                <div
                  key={conn.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    conn.connected
                      ? "border-[#09090B] bg-white"
                      : "border-[#E4E4E7] bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#09090B]">
                          {conn.name}
                        </span>
                        <span className="text-[11px] text-[#52525B]">· {conn.category}</span>
                      </div>
                      <p className="text-xs text-[#52525B] mt-1">{conn.arabicRole}</p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={conn.connected}
                      aria-label={t(
                        lang,
                        `تبديل حالة اتصال ${conn.name}`,
                        `Toggle ${conn.name} connection`
                      )}
                      onClick={() => onToggleConnector(conn.id)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        conn.connected ? "bg-[#09090B]" : "bg-zinc-300"
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          conn.connected
                            ? lang === "ar"
                              ? "-translate-x-5"
                              : "translate-x-5"
                            : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#E4E4E7]">
                    <span className={conn.connected ? "font-semibold text-[#09090B]" : "text-[#52525B]"}>
                      {conn.connected ? t(lang, "متصل", "Connected") : t(lang, "غير متصل", "Disconnected")}
                    </span>
                    <span className="text-[#52525B]">{conn.lastSync}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Reel-to-Script & Shopping List Converter */}
      {tab === "reel" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(
                  lang,
                  "محول الريلز إلى سيناريو وقائمة تسوق ومهام",
                  "Reel-to-Script & Action Checklist Converter"
                )}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "الصق نص ريل شاهدته أو فكرة سريعة، وسيحوّلها الوكيل إلى سيناريو تصوير منظم مع قائمة مشتريات ومهام جاهزة للتنفيذ.",
                  "Paste a reel transcript or rough idea and Buse AI will turn it into a timed shooting script plus an interactive shopping & task checklist."
                )}
              </p>
            </div>

            <textarea
              rows={3}
              value={reelInput}
              onChange={(e) => setReelInput(e.target.value)}
              placeholder={t(
                lang,
                "مثال: ريل يشرح تجهيز ركن قهوة منزلي أنيق بميزانية اقتصادية مع إضاءة دافئة وطاحونة يدوية...",
                "e.g., A reel showing how to build a minimalist home coffee corner on a budget with warm lighting and a hand grinder..."
              )}
              className="w-full bg-white border border-[#E4E4E7] rounded-xl px-4 py-3 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              {brandVoice ? (
                <button
                  type="button"
                  onClick={onToggleBrandVoice}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    useBrandVoice
                      ? "border-[#09090B] bg-[#09090B] text-white"
                      : "border-[#E4E4E7] bg-white text-[#09090B] hover:bg-zinc-100"
                  }`}
                >
                  <Feather className="w-3.5 h-3.5" />
                  <span>
                    {t(lang, "اكتب بأسلوبي الخاص", "Write in My Brand Voice")}
                    {useBrandVoice ? " ✓" : ""}
                  </span>
                </button>
              ) : (
                <span className="text-xs text-[#52525B]">
                  {t(lang, "يمكنك استنساخ أسلوبك من تبويب الهوية", "Tip: Clone your voice in the first tab")}
                </span>
              )}

              <button
                type="button"
                onClick={handleConvertReel}
                disabled={reelLoading || !reelInput.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-2 transition-colors"
              >
                {reelLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Clapperboard className="w-4 h-4" />
                )}
                <span>{t(lang, "تحويل إلى سيناريو وقائمة", "Convert to Script & List")}</span>
              </button>
            </div>

            {reelError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {reelError}
              </div>
            )}
          </div>

          {reelOutput && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#09090B]">
                  {reelOutput.reelTitle}
                </h3>

                <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs">
                  <div className="font-semibold text-[#09090B] mb-1">
                    {t(lang, "الجملة الخطافية (Hook)", "Opening Hook")}
                  </div>
                  <p className="text-[#52525B]">{reelOutput.hook}</p>
                </div>

                <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-[#F8FAFC]">
                  {reelOutput.bodySections.map((sec, idx) => (
                    <div key={idx} className="p-3.5 space-y-1 text-xs">
                      <div className="font-mono font-semibold text-[#09090B] tabular-nums">{sec.timing}</div>
                      <div className="text-[#09090B] font-medium">{sec.spokenLine}</div>
                      <div className="text-[#52525B]">
                        {t(lang, "المشهد:", "Scene:")} {sec.visualAction}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs">
                  <span className="font-semibold text-[#09090B]">
                    {t(lang, "دعوة الإجراء (CTA):", "Call to Action (CTA):")}{" "}
                  </span>
                  <span className="text-[#52525B]">{reelOutput.cta}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#09090B]">
                  {t(lang, "قائمة التسوق والمهام التنفيذية", "Shopping & Production Checklist")}
                </h3>
                <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-[#F8FAFC]">
                  {reelOutput.shoppingAndTasks.map((task, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleShoppingTask(idx)}
                      className={`w-full ${
                        lang === "ar" ? "text-right" : "text-left"
                      } px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-100 transition-colors`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {task.checked ? (
                          <CheckSquare className="w-4 h-4 text-[#09090B] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-medium truncate ${
                              task.checked ? "line-through text-zinc-400" : "text-[#09090B]"
                            }`}
                          >
                            {task.item}
                          </div>
                          <div className="text-[11px] text-[#52525B]">
                            {lang === "en"
                              ? task.category === "مشتريات"
                                ? "Shopping"
                                : task.category === "معدات"
                                  ? "Gear"
                                  : task.category === "مهمة تنفيذية"
                                    ? "Action Task"
                                    : task.category
                              : task.category}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#09090B] tabular-nums shrink-0">
                        {task.estimatedCost}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Meta Ads Analyzer */}
      {tab === "ads" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "محلل أداء إعلانات ميتا (Meta Ads Analyzer)", "Meta Ads Performance Analyzer")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "أدخل مؤشرات حملتك الحالية للحصول على تشخيص رقمي وتوصيات عملية لخفض التكلفة ورفع التحويلات.",
                  "Enter your current campaign metrics for an AI diagnostic, CPA breakdown, and actionable optimization steps."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "اسم الحملة", "Campaign Name")}
                </label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "الإنفاق ($ Spend)", "Spend ($)")}
                </label>
                <input
                  type="number"
                  step="any"
                  value={spend}
                  onChange={(e) => setSpend(e.target.value)}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "نسبة النقر (% CTR)", "CTR (%)")}
                </label>
                <input
                  type="number"
                  step="any"
                  value={ctr}
                  onChange={(e) => setCtr(e.target.value)}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "تكلفة النقرة ($ CPC)", "CPC ($)")}
                </label>
                <input
                  type="number"
                  step="any"
                  value={cpc}
                  onChange={(e) => setCpc(e.target.value)}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "التحويلات (Conversions)", "Conversions")}
                </label>
                <input
                  type="number"
                  value={conversions}
                  onChange={(e) => setConversions(e.target.value)}
                  className="w-full bg-white border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAnalyzeAds}
                disabled={adsLoading}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-2 transition-colors"
              >
                {adsLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BarChart3 className="w-4 h-4" />
                )}
                <span>{t(lang, "تحليل الحملة واقتراح التحسينات", "Analyze Campaign & Optimize")}</span>
              </button>
            </div>

            {adsError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {adsError}
              </div>
            )}
          </div>

          {adsResult && (
            <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                  <div className="text-xs text-[#52525B]">{t(lang, "حالة الحملة", "Campaign Health")}</div>
                  <div className="mt-1 text-base font-bold text-[#09090B]">
                    {lang === "en"
                      ? adsResult.healthStatus === "ممتاز"
                        ? "Healthy / Strong"
                        : adsResult.healthStatus === "جيد يحتاج تحسين"
                          ? "Good — Needs Tuning"
                          : adsResult.healthStatus === "حرج يحتاج تدخل"
                            ? "Critical — Needs Action"
                            : adsResult.healthStatus
                      : adsResult.healthStatus}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                  <div className="text-xs text-[#52525B]">
                    {t(lang, "تكلفة الاستحواذ (CPA)", "Cost Per Acquisition (CPA)")}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#09090B] tabular-nums">
                    {adsResult.cpaCalculated}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                  <div className="text-xs text-[#52525B]">
                    {t(lang, "معدل التحويل التقديري", "Estimated Conversion Rate")}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#09090B] tabular-nums">
                    {Number(spend) > 0 && Number(cpc) > 0
                      ? `${((Number(conversions) / (Number(spend) / Number(cpc))) * 100).toFixed(1)}%`
                      : "—"}
                  </div>
                </div>
              </div>

              <p className="text-sm text-[#09090B] leading-relaxed">{adsResult.diagnosisSummary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#09090B]">
                    {t(lang, "توصيات التحسين", "Optimization Recommendations")}
                  </h4>
                  <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-[#F8FAFC]">
                    {adsResult.recommendations.map((rec, i) => (
                      <div key={i} className="p-4 text-xs space-y-1">
                        <div className="font-semibold text-[#09090B]">{rec.area}</div>
                        <div className="text-[#52525B]">{rec.action}</div>
                        <div className="text-[#09090B] font-medium">
                          {t(lang, "الأثر المتوقع:", "Expected impact:")} {rec.expectedImpact}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#09090B]">
                    {t(lang, "أفكار اختبارات A/B", "A/B Test Ideas")}
                  </h4>
                  <ul className="border border-[#E4E4E7] rounded-xl bg-[#F8FAFC] p-4 space-y-2 text-xs text-[#52525B] list-disc list-inside">
                    {adsResult.abTestIdeas.map((idea, i) => (
                      <li key={i}>{idea}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4. Instant AI Game Maker & Spaces Builder */}
      {tab === "spaces" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#09090B]">
                  {t(
                    lang,
                    "صانع الألعاب الفوري وبناء الواجهات (AI Game Maker & Spaces)",
                    "Instant AI Game Maker & Spaces Builder"
                  )}
                </h2>
                <p className="text-xs text-[#52525B] mt-1">
                  {t(
                    lang,
                    "اطلب أي لعبة (ميني فيفا، سباق سيارات، تصويب فضائي، ألغاز) وسيبنيها Buse AI بمحرك 60 إطار/ثانية ومؤثرات صوتية وتحكم لوحة المفاتيح واللمس.",
                    "Describe any game (Mini FIFA Soccer, Racing, Space Shooter, Puzzle) or web app — Buse AI engineers a 60fps Canvas build with Web Audio SFX, dual keyboard/touch controls, and fullscreen mode."
                  )}
                </p>
              </div>

              {/* Mode Selector */}
              <div className="flex items-center p-1 rounded-xl bg-white border border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setSpaceMode("auto")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    spaceMode === "auto"
                      ? "bg-[#09090B] text-white"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  {t(lang, "تلقائي", "Auto")}
                </button>
                <button
                  type="button"
                  onClick={() => setSpaceMode("game")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    spaceMode === "game"
                      ? "bg-[#09090B] text-white"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{t(lang, "لعبة AAA", "AAA Game")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpaceMode("ui")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    spaceMode === "ui"
                      ? "bg-[#09090B] text-white"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  <Layout className="w-3.5 h-3.5" />
                  <span>{t(lang, "واجهة ويب", "Web UI")}</span>
                </button>
              </div>
            </div>

            {/* Instant AAA Game Starters */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#09090B]">
                {t(lang, "تشغيل فوري لألعاب استوديو جاهزة:", "Instant Studio Game Presets:")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  {
                    id: "fifa",
                    title: t(lang, "ميني فيفا كرة قدم", "Mini FIFA Soccer"),
                    desc: t(
                      lang,
                      "ملعب عشبي، شباك تهتز، حارس ذكي ومؤثرات",
                      "Stadium pitch, rippling nets, smart GK & AI"
                    ),
                    prompt:
                      lang === "en"
                        ? "Build a studio-quality Mini FIFA 2v2 / 1v1 Soccer game with mowed stadium grass pitch stripes, crisp field markings, goal nets that visibly ripple on goals, animated jersey players with numbers, smart diving goalkeeper + AI striker, shot power bar, kick/whistle/crowd Web Audio SFX, and dual WASD+Space & mobile touch joystick controls."
                        : "أنشئ لعبة كرة قدم ميني فيفا احترافية بملعب عشبي مخطط، خطوط واضحة، شباك مرمى تهتز وتتفاعل عند تسجيل الأهداف، لاعبين متحركين بقمصان وأرقام، حارس مرمى ذكي ومهاجم AI، شريط قوة التسديد، أصوات ركل وصافرة حكم وتشجيع جمهور عبر Web Audio API، وتحكم مزدوج باللوحة وعصا لمس.",
                  },
                  {
                    id: "racing",
                    title: t(lang, "سباق الانجراف السريع", "Apex Drift Racing"),
                    desc: t(
                      lang,
                      "مسار سباق، أثر إطارات، نيترو ومنافسين AI",
                      "Circuit track, drift skid marks, nitro & AI rivals"
                    ),
                    prompt:
                      lang === "en"
                        ? "Build an arcade top-down Apex Drift Racing game with a detailed asphalt circuit, red/white curbs, tire skid marks while drifting, nitro boost flame particles, screen-shake on collisions, smart AI rival cars, lap & speed HUD, Web Audio engine/drift/boost SFX, and keyboard + touch joystick controls."
                        : "أنشئ لعبة سباق سيارات وانجراف احترافية بمضمار أسفلت وحواف، آثار إطارات عند الانجراف، شرارات نيترو، اهتزاز كاميرا عند التصادم، سيارات منافسة ذكية، عداد سرعة ولفات، مؤثرات صوتية للمحرك والنيترو، وتحكم لوحة مفاتيح ولمس.",
                  },
                  {
                    id: "shooter",
                    title: t(lang, "معركة الفضاء", "Starlight Space Shooter"),
                    desc: t(
                      lang,
                      "نجوم متحركة، ليزر، موجات أعداء وانفجارات",
                      "Parallax starfield, plasma trails & enemy waves"
                    ),
                    prompt:
                      lang === "en"
                        ? "Build a 60fps Starlight Space Shooter arcade game with multi-layer parallax stars, glowing plasma laser trails, thruster particles, enemy wave formations with boss waves, shield/rapid-fire powerups, screen-shake explosions, Web Audio laser/explosion SFX, and keyboard + touch joystick controls."
                        : "أنشئ لعبة تصويب فضائية بسرعة 60 إطار/ثانية مع نجوم متعددة الطبقات، أشعة ليزر متوهجة، موجات أعداء وزعماء، دروع وترقيات، انفجارات جسيمات واهتزاز شاشة، مؤثرات صوتية، وتحكم لوحة مفاتيح وعصا لمس.",
                  },
                  {
                    id: "puzzle",
                    title: t(lang, "ألغاز ومطابقة الجواهر", "Gem Cascade Puzzle"),
                    desc: t(
                      lang,
                      "تأثيرات تتالي، مضاعفات نقاط، تلميحات ذكية",
                      "Cascading combos, particle bursts & score multipliers"
                    ),
                    prompt:
                      lang === "en"
                        ? "Build a high-polish Gem Cascade Match-3 Puzzle game on HTML5 Canvas with glowing beveled gems, smooth swap/drop animations, chain combo multipliers, sparkle particle bursts, smart hint & move counter HUD, procedural Web Audio chimes/fanfare, and responsive mouse/touch/keyboard controls."
                        : "أنشئ لعبة ألغاز ومطابقة جواهر احترافية على Canvas مع جواهر لامعة، حركات سقوط سلسة، مضاعفات تتالي، انفجارات شرارات، نظام تلميح وعداد حركات، أصوات نغمات وفوز عبر Web Audio API، وتحكم باللمس واللوحة.",
                  },
                ].map((starter) => (
                  <button
                    key={starter.id}
                    type="button"
                    disabled={spaceLoading}
                    onClick={() => handleBuildSpace(starter.prompt, "game")}
                    className="text-start p-3 rounded-xl border border-[#E4E4E7] bg-white hover:border-[#09090B] hover:bg-zinc-50 disabled:opacity-50 transition-colors space-y-1"
                  >
                    <div className="text-xs font-bold text-[#09090B] flex items-center justify-between gap-2">
                      <span>{starter.title}</span>
                      <Gamepad2 className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#52525B] leading-snug">{starter.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={spacePrompt}
                onChange={(e) => setSpacePrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleBuildSpace();
                  }
                }}
                placeholder={t(
                  lang,
                  "مثال: لعبة كرة قدم ميني فيفا أو سباق سيارات أو صفحة هبوط تفاعلية...",
                  "e.g., Mini FIFA Soccer game, Neon Drift Racing, or interactive dashboard..."
                )}
                className="flex-1 bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
              />
              <button
                type="button"
                onClick={() => handleBuildSpace()}
                disabled={spaceLoading || !spacePrompt.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {spaceLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : spaceMode === "ui" ? (
                  <Layout className="w-4 h-4" />
                ) : (
                  <Gamepad2 className="w-4 h-4" />
                )}
                <span>
                  {spaceLoading
                    ? t(lang, "جارٍ التطوير...", "Building...")
                    : spaceMode === "game"
                    ? t(lang, "بناء اللعبة الآن", "Generate Game")
                    : t(lang, "توليد وبناء فوري", "Build Instantly")}
                </span>
              </button>
            </div>

            {spaceError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {spaceError}
              </div>
            )}
          </div>

          {spaceOutput && (
            <div
              ref={previewContainerRef}
              className={`rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden flex flex-col ${
                fallbackFullscreen ? "fixed inset-0 z-50 rounded-none p-3 sm:p-4" : ""
              }`}
            >
              <div className="px-5 py-3.5 border-b border-[#E4E4E7] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-[#09090B] truncate">
                    {spaceOutput.spaceTitle}
                  </h3>
                  <p className="text-xs text-[#52525B] truncate">{spaceOutput.notes}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center p-1 rounded-xl bg-white border border-[#E4E4E7]">
                    <button
                      type="button"
                      onClick={() => setSpaceViewMode("preview")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                        spaceViewMode === "preview"
                          ? "bg-[#09090B] text-white"
                          : "text-[#52525B] hover:text-[#09090B]"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t(lang, "لعب ومعاينة", "Play & Preview")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpaceViewMode("code")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                        spaceViewMode === "code"
                          ? "bg-[#09090B] text-white"
                          : "text-[#52525B] hover:text-[#09090B]"
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{t(lang, "الكود", "Code")}</span>
                    </button>
                  </div>

                  {spaceViewMode === "preview" && (
                    <button
                      type="button"
                      onClick={togglePreviewFullscreen}
                      className="px-3.5 py-1.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      {isFullscreen || fallbackFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isFullscreen || fallbackFullscreen
                          ? t(lang, "إنهاء ملء الشاشة", "Exit Fullscreen")
                          : t(lang, "ملء الشاشة (Fullscreen)", "Fullscreen")}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(spaceOutput.htmlCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1600);
                    }}
                    className="px-3.5 py-1.5 rounded-xl border border-[#E4E4E7] bg-white hover:bg-zinc-100 text-xs text-[#09090B] font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copiedCode ? t(lang, "تم النسخ", "Copied") : t(lang, "نسخ HTML", "Copy HTML")}
                    </span>
                  </button>
                </div>
              </div>

              {spaceViewMode === "preview" ? (
                <div className={`p-3 sm:p-4 bg-[#F8FAFC] ${isFullscreen || fallbackFullscreen ? "flex-1 flex" : ""}`}>
                  <iframe
                    title={spaceOutput.spaceTitle}
                    srcDoc={spaceOutput.htmlCode}
                    sandbox="allow-scripts"
                    allow="fullscreen; autoplay"
                    allowFullScreen
                    className={
                      isFullscreen || fallbackFullscreen
                        ? "w-full h-full min-h-[520px] flex-1 rounded-2xl border border-zinc-200 shadow-lg bg-white"
                        : "min-h-[520px] w-full rounded-2xl border border-zinc-200 shadow-lg bg-white"
                    }
                  />
                </div>
              ) : (
                <pre
                  dir="ltr"
                  className="p-6 bg-[#F8FAFC] text-xs font-mono text-[#09090B] overflow-x-auto max-h-[560px]"
                >
                  {spaceOutput.htmlCode}
                </pre>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
