import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Headphones,
  Loader2,
  Lock,
  Mic,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Square,
  Users,
  Video,
} from "lucide-react";
import type {
  AppLang,
  BrandVoiceProfile,
  MemoryItem,
  PodcastEpisode,
  PodcastHost,
  PodcastVibe,
} from "../../types";
import { postGemini } from "../../utils/api";
import { t } from "../../utils/i18n";

interface PodcastStudioWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  episodes: PodcastEpisode[];
  onSaveEpisodes: (episodes: PodcastEpisode[]) => void;
  brandVoice: BrandVoiceProfile | null;
  useBrandVoice: boolean;
  onAwardXp: (amount: number, reason: string) => void;
}

const HOST_PERSONALITY_PRESETS = [
  {
    id: "curious",
    labelAr: "مذيع محاور فضولي",
    labelEn: "Curious Lead Host",
    toneAr: "حيوية ومتحمسة",
    toneEn: "Warm & Curious",
    pitch: 1.05,
    rate: 1.02,
    accentHex: "#09090B",
  },
  {
    id: "expert",
    labelAr: "خبير تقني هادئ",
    labelEn: "Calm Tech Expert",
    toneAr: "عميقة وهادئة وموثوقة",
    toneEn: "Calm & Analytical",
    pitch: 0.86,
    rate: 0.96,
    accentHex: "#3F3F46",
  },
  {
    id: "critic",
    labelAr: "ناقد فكاهي",
    labelEn: "Witty Devil's Advocate",
    toneAr: "سريعة وساخرة بذوق",
    toneEn: "Snappy & Witty",
    pitch: 1.16,
    rate: 1.08,
    accentHex: "#71717A",
  },
];

function createDefaultHosts(lang: AppLang): PodcastHost[] {
  return [
    {
      id: "host-1",
      name: lang === "en" ? "Tariq" : "طارق",
      personality: lang === "en" ? "Curious Lead Host" : "مذيع محاور فضولي",
      voiceTone: lang === "en" ? "Warm & Engaging" : "دافئة ومتحمسة",
      accentHex: "#09090B",
      pitch: 1.04,
      rate: 1.02,
    },
    {
      id: "host-2",
      name: lang === "en" ? "Layla" : "ليلى",
      personality: lang === "en" ? "Calm Tech Expert" : "خبيرة تقنية هادئة",
      voiceTone: lang === "en" ? "Calm & Authoritative" : "عميقة وهادئة وموثوقة",
      accentHex: "#3F3F46",
      pitch: 0.9,
      rate: 0.96,
    },
    {
      id: "host-3",
      name: lang === "en" ? "Ziad" : "زياد",
      personality: lang === "en" ? "Witty Critic" : "ناقد فكاهي",
      voiceTone: lang === "en" ? "Quick & Playful" : "سريعة ومرحة",
      accentHex: "#71717A",
      pitch: 1.15,
      rate: 1.07,
    },
  ];
}

function BuseWatermarkOverlay({
  lang,
  compact = false,
}: {
  lang: AppLang;
  compact?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden z-20"
    >
      {/* Large Bold Diagonal Watermark */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={`-rotate-24 text-center font-display font-black tracking-wide text-[#09090B]/10 whitespace-nowrap ${
            compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-4xl lg:text-5xl"
          }`}
        >
          {t(lang, "Buse AI — صُنع بواسطة Buse AI", "Buse AI — Powered by Buse AI")}
        </div>
      </div>

      {/* Top Corner Lock Badge */}
      <div
        className={`absolute top-3 ${
          lang === "ar" ? "left-3" : "right-3"
        } flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/95 border border-[#09090B] text-xs font-bold text-[#09090B] backdrop-blur-sm`}
      >
        <Radio className="w-3.5 h-3.5 text-[#09090B] shrink-0" />
        <span className="whitespace-nowrap">
          {t(lang, "Buse AI — صُنع بواسطة Buse AI", "Buse AI — Powered by Buse AI")}
        </span>
      </div>

      {/* Bottom Opposite Corner Watermark */}
      <div
        className={`hidden sm:flex absolute bottom-3 ${
          lang === "ar" ? "right-3" : "left-3"
        } items-center gap-1 text-[11px] font-semibold text-[#52525B] bg-[#F4F4F5]/95 px-2 py-0.5 rounded border border-[#E4E4E7]`}
      >
        <Lock className="w-3 h-3 text-[#09090B] shrink-0" />
        <span>Buse AI Watermark · Enterprise Locked</span>
      </div>
    </div>
  );
}

export function PodcastStudioWorkspace({
  lang,
  memories,
  episodes,
  onSaveEpisodes,
  brandVoice,
  useBrandVoice,
  onAwardXp,
}: PodcastStudioWorkspaceProps) {
  const [topicOrArticle, setTopicOrArticle] = useState("");
  const [vibe, setVibe] = useState<PodcastVibe>("deep_dive");
  const [hostCount, setHostCount] = useState<2 | 3>(2);
  const [hosts, setHosts] = useState<PodcastHost[]>(() => createDefaultHosts(lang));

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeEpisode, setActiveEpisode] = useState<PodcastEpisode | null>(
    () => episodes[0] || null
  );

  // Player & Preview States
  const [stageMode, setStageMode] = useState<"stage" | "reel_9_16" | "video_16_9" | "export_card">(
    "stage"
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [copiedScript, setCopiedScript] = useState(false);
  const [speechSupported] = useState<boolean>(
    () => typeof window !== "undefined" && "speechSynthesis" in window
  );

  const playSessionRef = useRef<number>(0);
  const pauseTimerRef = useRef<number | null>(null);

  const activeHosts = hosts.slice(0, hostCount);

  useEffect(() => {
    setHosts((prev) => {
      const defaults = createDefaultHosts(lang);
      const arDefaults = createDefaultHosts("ar");
      const enDefaults = createDefaultHosts("en");
      return prev.map((h, i) => {
        const isDefault =
          h.name === arDefaults[i]?.name || h.name === enDefaults[i]?.name;
        return isDefault ? defaults[i] : h;
      });
    });
  }, [lang]);

  useEffect(() => {
    return () => {
      playSessionRef.current += 1;
      if (pauseTimerRef.current) window.clearTimeout(pauseTimerRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function updateHost(idx: number, patch: Partial<PodcastHost>) {
    setHosts((prev) => prev.map((h, i) => (i === idx ? { ...h, ...patch } : h)));
  }

  function applyPresetToHost(idx: number, presetId: string) {
    const preset = HOST_PERSONALITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateHost(idx, {
      personality: lang === "en" ? preset.labelEn : preset.labelAr,
      voiceTone: lang === "en" ? preset.toneEn : preset.toneAr,
      pitch: preset.pitch,
      rate: preset.rate,
      accentHex: preset.accentHex,
    });
  }

  async function handleGeneratePodcast() {
    if (!topicOrArticle.trim() || generating) return;
    stopPlayback();
    setErrorMsg(null);
    setGenerating(true);

    try {
      const payloadHosts = activeHosts.map((h) => ({
        id: h.id,
        name: h.name.trim() || h.id,
        personality: h.personality,
        voiceTone: h.voiceTone,
      }));

      const res = await postGemini<{
        episodeTitle: string;
        episodeSubtitle: string;
        estimatedDuration: string;
        lines: Array<{
          speakerId: string;
          speakerName: string;
          roleLabel: string;
          text: string;
          reactionTag?: string;
          pauseAfterMs: number;
        }>;
      }>("/api/gemini/podcast", {
        topicOrArticle: topicOrArticle.trim(),
        vibe,
        hosts: payloadHosts,
        lang,
        brandVoiceDirective:
          useBrandVoice && brandVoice ? brandVoice.systemDirective : undefined,
        memories,
      });

      const newEpisode: PodcastEpisode = {
        id: `pod-${Date.now()}`,
        episodeTitle: res.episodeTitle,
        episodeSubtitle: res.episodeSubtitle,
        vibe,
        estimatedDuration: res.estimatedDuration,
        hosts: activeHosts,
        lines: res.lines.map((l, idx) => ({
          ...l,
          id: `line-${Date.now()}-${idx}`,
        })),
        createdAt: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setActiveEpisode(newEpisode);
      setActiveLineIdx(0);
      onSaveEpisodes([newEpisode, ...episodes].slice(0, 12));
      onAwardXp(35, t(lang, "إنتاج حلقة بودكاست ذكية", "Produced AI Podcast episode"));
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  function stopPlayback() {
    playSessionRef.current += 1;
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
  }

  function speakLineAt(episode: PodcastEpisode, index: number, sessionId: number) {
    if (sessionId !== playSessionRef.current) return;
    if (index >= episode.lines.length) {
      setIsPlaying(false);
      setIsPaused(false);
      setActiveLineIdx(0);
      return;
    }

    setActiveLineIdx(index);
    const line = episode.lines[index];
    const hostIndex = Math.max(
      0,
      episode.hosts.findIndex(
        (h) => h.id === line.speakerId || h.name.trim() === line.speakerName.trim()
      )
    );
    const host = episode.hosts[hostIndex] || episode.hosts[0];

    if (!speechSupported) {
      // Fallback visual reading timer if browser lacks speechSynthesis
      const approxMs = Math.max(2200, Math.min(6000, line.text.length * 45));
      pauseTimerRef.current = window.setTimeout(() => {
        speakLineAt(episode, index + 1, sessionId);
      }, approxMs);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(line.text);
    const isArabicLine = /[\u0600-\u06FF]/.test(line.text);
    utterance.lang = isArabicLine ? "ar-SA" : "en-US";

    const availableVoices = window.speechSynthesis.getVoices();
    const matchingVoices = availableVoices.filter((v) =>
      isArabicLine ? v.lang.toLowerCase().startsWith("ar") : v.lang.toLowerCase().startsWith("en")
    );
    if (matchingVoices.length > 0) {
      utterance.voice = matchingVoices[hostIndex % matchingVoices.length];
    }

    utterance.pitch = host?.pitch ?? 1;
    utterance.rate = Math.min(1.6, Math.max(0.65, (host?.rate ?? 1) * speedMultiplier));

    utterance.onend = () => {
      if (sessionId !== playSessionRef.current) return;
      const pauseDuration = Math.max(250, Math.min(1400, line.pauseAfterMs || 450));
      pauseTimerRef.current = window.setTimeout(() => {
        speakLineAt(episode, index + 1, sessionId);
      }, pauseDuration);
    };

    utterance.onerror = () => {
      if (sessionId !== playSessionRef.current) return;
      pauseTimerRef.current = window.setTimeout(() => {
        speakLineAt(episode, index + 1, sessionId);
      }, 600);
    };

    window.speechSynthesis.speak(utterance);
  }

  function handlePlayOrResume(startIdx?: number) {
    if (!activeEpisode || activeEpisode.lines.length === 0) return;

    if (isPaused && startIdx === undefined && speechSupported) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }

    const idx = startIdx ?? activeLineIdx;
    playSessionRef.current += 1;
    const sessionId = playSessionRef.current;
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    setIsPlaying(true);
    setIsPaused(false);
    speakLineAt(activeEpisode, idx, sessionId);
  }

  function handlePause() {
    if (!isPlaying) return;
    if (speechSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    } else {
      stopPlayback();
    }
  }

  function buildExportText(ep: PodcastEpisode): string {
    const brandTag = t(lang, "Buse AI — صُنع بواسطة Buse AI", "Buse AI — Powered by Buse AI");
    const header = `================================================\n${brandTag}\n${ep.episodeTitle}\n${ep.episodeSubtitle}\n(${ep.estimatedDuration})\n================================================\n\n`;
    const body = ep.lines
      .map(
        (l, i) =>
          `[${i + 1}] ${l.speakerName} (${l.roleLabel})${l.reactionTag ? ` — [${l.reactionTag}]` : ""}:\n${l.text}\n`
      )
      .join("\n");
    const footer = `\n------------------------------------------------\n${brandTag} | Enterprise White-Label Locked`;
    return `${header}${body}${footer}`;
  }

  function handleCopyTranscript() {
    if (!activeEpisode) return;
    navigator.clipboard?.writeText(buildExportText(activeEpisode));
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
  }

  function handleDownloadTranscript() {
    if (!activeEpisode) return;
    const blob = new Blob([buildExportText(activeEpisode)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buse-ai-podcast-${activeEpisode.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const currentLine = activeEpisode?.lines[activeLineIdx] || null;
  const currentHost =
    activeEpisode?.hosts.find(
      (h) =>
        currentLine &&
        (h.id === currentLine.speakerId || h.name.trim() === currentLine.speakerName.trim())
    ) ||
    activeEpisode?.hosts[0] ||
    activeHosts[0];

  return (
    <div className="space-y-6">
      {/* 1. Episode & Hosts Setup */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mic className="w-5 h-5 text-[#09090B] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#09090B]">
              {t(lang, "إعداد الحلقة والشخصيات الصوتية", "Episode & AI Hosts Setup")}
            </h2>
          </div>
          <span className="text-xs text-[#52525B]">
            {t(
              lang,
              "محرك Buse AI المجاني + Web Speech متعدد الأصوات",
              "Free-Tier Buse AI + Multi-Voice Web Speech"
            )}
          </span>
        </div>

        {/* Topic Input + Quick Samples */}
        <div className="space-y-3">
          <label className="block text-xs font-medium text-[#09090B]">
            {t(
              lang,
              "موضوع الحلقة، فكرة النقاش، أو الصق مقالاً لتحويله إلى بودكاست",
              "Episode Topic, Debate Idea, or Paste an Article to Convert"
            )}
          </label>
          <textarea
            rows={4}
            value={topicOrArticle}
            onChange={(e) => setTopicOrArticle(e.target.value)}
            placeholder={t(
              lang,
              "مثال: كيف سيغير الذكاء الاصطناعي مستقبل التجارة الإلكترونية في العالم العربي خلال 2026؟ أو الصق نص مقالك هنا...",
              "e.g. How autonomous AI agents are reshaping e-commerce and solo founders in 2026..."
            )}
            className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-4 py-3 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#52525B]">
              {t(lang, "أمثلة سريعة:", "Quick prompts:")}
            </span>
            {[
              {
                ar: "مستقبل العمل الحر والوكلاء الذكيين في الخليج",
                en: "The future of freelance work with AI agents",
              },
              {
                ar: "لماذا تفشل 70% من المتاجر الإلكترونية في عامها الأول؟",
                en: "Why 70% of online stores fail in year one",
              },
              {
                ar: "عادات صباحية مثبتة علمياً لرفع التركيز والطاقة",
                en: "Science-backed morning habits for focus & energy",
              },
            ].map((sample, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setTopicOrArticle(lang === "en" ? sample.en : sample.ar)}
                className="text-xs px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
              >
                {lang === "en" ? sample.en : sample.ar}
              </button>
            ))}
          </div>
        </div>

        {/* Vibe & Host Count Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#09090B]">
              {t(lang, "طابع الحلقة والمدة", "Episode Vibe & Format")}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "deep_dive",
                    ar: "حوار عميق",
                    en: "Deep Dive",
                    subAr: "~5 دقائق",
                    subEn: "~5 min",
                  },
                  {
                    id: "quick_3min",
                    ar: "نقاش سريع 3 دقائق",
                    en: "Quick 3-Min",
                    subAr: "إيقاع سريع",
                    subEn: "Fast Debate",
                  },
                  {
                    id: "storytelling",
                    ar: "بودكاست قصصي",
                    en: "Storytelling",
                    subAr: "سرد مشوق",
                    subEn: "Narrative",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVibe(opt.id)}
                  className={`px-3 py-2.5 rounded-xl border text-center transition-colors ${
                    vibe === opt.id
                      ? "bg-[#09090B] border-[#09090B] text-white"
                      : "bg-[#F8FAFC] border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap truncate">
                    {lang === "en" ? opt.en : opt.ar}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      vibe === opt.id ? "text-zinc-300" : "text-[#52525B]"
                    }`}
                  >
                    {lang === "en" ? opt.subEn : opt.subAr}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#09090B]">
              {t(lang, "عدد المذيعين المشاركين", "Number of AI Hosts")}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {([2, 3] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setHostCount(cnt)}
                  className={`px-4 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    hostCount === cnt
                      ? "bg-[#09090B] border-[#09090B] text-white"
                      : "bg-[#F8FAFC] border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>
                    {cnt === 2
                      ? t(lang, "مذيعان (حوار ثنائي)", "2 Hosts (Duo)")
                      : t(lang, "3 مذيعين (طاولة نقاش)", "3 Hosts (Panel)")}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Host Customization Cards */}
        <div
          className={`grid grid-cols-1 ${
            hostCount === 3 ? "md:grid-cols-3" : "md:grid-cols-2"
          } gap-4`}
        >
          {activeHosts.map((host, idx) => (
            <div
              key={host.id}
              className="rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: host.accentHex }}
                  >
                    {host.name.slice(0, 2)}
                  </div>
                  <span className="text-xs font-semibold text-[#09090B]">
                    {t(lang, `المذيع ${idx + 1}`, `Host ${idx + 1}`)}
                  </span>
                </div>
                <select
                  aria-label={t(lang, "قالب الشخصية", "Personality Preset")}
                  onChange={(e) => applyPresetToHost(idx, e.target.value)}
                  defaultValue=""
                  className="text-[11px] bg-white border border-[#E4E4E7] rounded-lg px-2 py-1 text-[#09090B] focus:outline-none focus:border-[#09090B]"
                >
                  <option value="" disabled>
                    {t(lang, "اختر قالباً...", "Preset...")}
                  </option>
                  {HOST_PERSONALITY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === "en" ? p.labelEn : p.labelAr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#52525B] mb-1">
                    {t(lang, "الاسم", "Name")}
                  </label>
                  <input
                    type="text"
                    value={host.name}
                    onChange={(e) => updateHost(idx, { name: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#E4E4E7] px-2.5 py-1.5 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#52525B] mb-1">
                    {t(lang, "نبرة الصوت", "Voice Tone")}
                  </label>
                  <input
                    type="text"
                    value={host.voiceTone}
                    onChange={(e) => updateHost(idx, { voiceTone: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#E4E4E7] px-2.5 py-1.5 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#52525B] mb-1">
                  {t(lang, "الشخصية والدور", "Personality & Role")}
                </label>
                <input
                  type="text"
                  value={host.personality}
                  onChange={(e) => updateHost(idx, { personality: e.target.value })}
                  className="w-full rounded-lg bg-white border border-[#E4E4E7] px-2.5 py-1.5 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1 text-[11px] text-[#52525B]">
                <label className="flex items-center gap-1.5 flex-1">
                  <span className="shrink-0">{t(lang, "الطبقة", "Pitch")}</span>
                  <input
                    type="range"
                    min="0.75"
                    max="1.35"
                    step="0.05"
                    value={host.pitch}
                    onChange={(e) => updateHost(idx, { pitch: Number(e.target.value) })}
                    className="w-full accent-[#09090B]"
                  />
                  <span className="font-mono tabular-nums text-[#09090B] w-8 text-center">
                    {host.pitch.toFixed(2)}
                  </span>
                </label>
              </div>
            </div>
          ))}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#09090B] bg-[#F4F4F5] px-4 py-3 text-xs text-[#09090B] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#09090B] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#52525B] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#09090B] shrink-0" />
            <span>
              {t(
                lang,
                "تُعرض علامة Buse AI المائية بشكل بارز على المشغل ومعاينة الفيديو والبطاقة المصدرة (إزالتها محصورة لخطط المؤسسات Enterprise).",
                "A prominent Buse AI watermark overlays the player, reel preview, and exported card (removal locked to Enterprise / White-Label plans)."
              )}
            </span>
          </p>

          <button
            type="button"
            disabled={generating || !topicOrArticle.trim()}
            onClick={handleGeneratePodcast}
            className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t(lang, "جاري تأليف الحلقة...", "Generating Episode...")}</span>
              </>
            ) : (
              <>
                <Headphones className="w-4 h-4" />
                <span>{t(lang, "توليد حلقة البودكاست الآن", "Generate AI Podcast")}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* 2. Podcast Player Stage, Reel/Video Preview & Export Card */}
      {activeEpisode ? (
        <section className="space-y-6">
          {/* Mode Switcher & Episode Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#09090B]">
                {activeEpisode.episodeTitle}
              </h3>
              <p className="text-xs text-[#52525B] mt-0.5">
                {activeEpisode.episodeSubtitle} · {activeEpisode.estimatedDuration} ·{" "}
                <span className="font-mono tabular-nums">{activeEpisode.lines.length}</span>{" "}
                {t(lang, "مقاطع حوارية", "segments")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F4F4F5] border border-[#E4E4E7] rounded-xl">
              {(
                [
                  { id: "stage", ar: "مسرح الصوت المباشر", en: "Audio Stage", icon: Headphones },
                  { id: "reel_9_16", ar: "معاينة Reel 9:16", en: "9:16 Reel", icon: Video },
                  { id: "video_16_9", ar: "معاينة فيديو 16:9", en: "16:9 Video", icon: Video },
                  { id: "export_card", ar: "بطاقة التصدير", en: "Export Card", icon: Download },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStageMode(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      stageMode === tab.id
                        ? "bg-[#09090B] text-white"
                        : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === "en" ? tab.en : tab.ar}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Watermarked Stage */}
          {stageMode === "export_card" ? (
            <div className="relative overflow-hidden rounded-2xl bg-white border border-[#E4E4E7] p-6 sm:p-8 space-y-5">
              <BuseWatermarkOverlay lang={lang} />

              <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 pt-6 sm:pt-2">
                <div>
                  <p className="text-xs text-[#52525B] font-semibold">
                    {t(lang, "بطاقة حلقة جاهزة للمشاركة والتصدير", "Shareable Episode & Script Card")}
                  </p>
                  <h4 className="font-display text-xl font-bold text-[#09090B] mt-1">
                    {activeEpisode.episodeTitle}
                  </h4>
                  <p className="text-xs text-[#52525B] mt-1">{activeEpisode.episodeSubtitle}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyTranscript}
                    className="px-3.5 py-2 rounded-xl bg-white border border-[#E4E4E7] hover:bg-zinc-100 text-xs font-medium text-[#09090B] flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {copiedScript ? (
                      <Check className="w-3.5 h-3.5 text-[#09090B]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedScript
                        ? t(lang, "تم النسخ!", "Copied!")
                        : t(lang, "نسخ النص مع العلامة", "Copy Script")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadTranscript}
                    className="px-3.5 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t(lang, "تنزيل ملف TXT", "Download TXT")}</span>
                  </button>
                </div>
              </div>

              <div className="relative z-10 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] p-4 max-h-72 overflow-y-auto space-y-2.5 text-xs text-[#09090B] leading-relaxed">
                {activeEpisode.lines.map((line, i) => (
                  <p key={line.id}>
                    <span className="font-bold text-[#09090B]">
                      [{i + 1}] {line.speakerName}:
                    </span>{" "}
                    {line.text}
                  </p>
                ))}
              </div>

              <div className="relative z-10 flex items-center justify-between text-xs text-[#52525B] pt-2 border-t border-[#E4E4E7]">
                <span>{t(lang, "Buse AI — صُنع بواسطة Buse AI", "Buse AI — Powered by Buse AI")}</span>
                <span className="flex items-center gap-1 text-[#09090B] font-medium">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {t(
                      lang,
                      "إزالة العلامة المائية محصورة لخطط Enterprise المخصصة",
                      "Watermark removal locked for Enterprise / White-Label plans"
                    )}
                  </span>
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Main Watermarked Stage / Video-Reel Frame */}
              <div className="xl:col-span-7">
                <div
                  className={`relative overflow-hidden rounded-2xl bg-[#F8FAFC] border border-[#E4E4E7] p-6 flex flex-col justify-between transition-all ${
                    stageMode === "reel_9_16"
                      ? "max-w-sm mx-auto aspect-[9/16]"
                      : stageMode === "video_16_9"
                        ? "aspect-video"
                        : "min-h-[360px]"
                  }`}
                >
                  <BuseWatermarkOverlay lang={lang} compact={stageMode === "reel_9_16"} />

                  {/* Hosts Avatars & Live Speaker Highlight */}
                  <div className="relative z-10 pt-8 flex flex-wrap items-center justify-center gap-3">
                    {activeEpisode.hosts.map((host) => {
                      const speakingNow =
                        currentHost?.id === host.id && (isPlaying || isPaused);
                      return (
                        <div
                          key={host.id}
                          className={`px-3.5 py-2.5 rounded-xl border transition-all flex items-center gap-3 ${
                            speakingNow
                              ? "bg-white border-[#09090B] ring-2 ring-[#09090B]/20 scale-[1.03]"
                              : "bg-white/80 border-[#E4E4E7] opacity-75"
                          }`}
                        >
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: host.accentHex }}
                          >
                            {host.name.slice(0, 2)}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#09090B] whitespace-nowrap">
                              {host.name}
                            </div>
                            <div className="text-[11px] text-[#52525B] whitespace-nowrap">
                              {host.personality}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Animated Audio Waveform */}
                  <div className="relative z-10 my-5 flex items-center justify-center gap-1.5 h-14">
                    {Array.from({ length: 22 }).map((_, barIdx) => {
                      const activeScale = isPlaying
                        ? 0.35 + ((barIdx * 7 + activeLineIdx * 3) % 10) * 0.065
                        : 0.2;
                      return (
                        <span
                          key={barIdx}
                          className="w-1.5 h-12 rounded-full transition-transform duration-200"
                          style={{
                            backgroundColor:
                              currentHost?.accentHex || "#09090B",
                            transform: `scaleY(${activeScale})`,
                            opacity: isPlaying ? 0.95 : 0.3,
                          }}
                        />
                      );
                    })}
                  </div>

                  {/* Live Caption / Subtitle Box */}
                  {currentLine && (
                    <div className="relative z-10 rounded-xl bg-white border border-[#E4E4E7] p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#09090B]">
                          {currentLine.speakerName} · {currentLine.roleLabel}
                        </span>
                        <span className="font-mono tabular-nums text-[#52525B]">
                          {activeLineIdx + 1} / {activeEpisode.lines.length}
                        </span>
                      </div>
                      <p className="text-sm text-[#09090B] leading-relaxed">{currentLine.text}</p>
                      {currentLine.reactionTag && (
                        <p className="text-[11px] text-[#52525B] font-medium">
                          {currentLine.reactionTag}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Player Transport Controls */}
                  <div className="relative z-10 mt-4 pt-3 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePlayOrResume(Math.max(0, activeLineIdx - 1))}
                        aria-label={t(lang, "المقطع السابق", "Previous line")}
                        className="p-2 rounded-lg bg-white border border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>

                      {isPlaying ? (
                        <button
                          type="button"
                          onClick={handlePause}
                          className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pause className="w-4 h-4" />
                          <span>{t(lang, "إيقاف مؤقت", "Pause")}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePlayOrResume()}
                          className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Play className="w-4 h-4" />
                          <span>
                            {isPaused
                              ? t(lang, "متابعة التشغيل", "Resume")
                              : t(lang, "تشغيل البودكاست", "Play Podcast")}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handlePlayOrResume(
                            Math.min(activeEpisode.lines.length - 1, activeLineIdx + 1)
                          )
                        }
                        aria-label={t(lang, "المقطع التالي", "Next line")}
                        className="p-2 rounded-lg bg-white border border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={stopPlayback}
                        aria-label={t(lang, "إيقاف", "Stop")}
                        className="p-2 rounded-lg bg-white border border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                      >
                        <Square className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[0.9, 1, 1.15, 1.25].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setSpeedMultiplier(spd)}
                          className={`px-2 py-1 rounded-md font-mono text-[11px] tabular-nums border ${
                            speedMultiplier === spd
                              ? "bg-[#09090B] border-[#09090B] text-white"
                              : "bg-white border-[#E4E4E7] text-[#52525B] hover:text-[#09090B]"
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Watermark Enterprise Notice */}
                <div className="mt-2.5 flex items-center justify-between text-xs text-[#52525B] px-1">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#09090B] shrink-0" />
                    <span>
                      {t(
                        lang,
                        "العلامة المائية (Buse AI) مفعّلة دائماً أثناء التشغيل والتسجيل. إزالتها مقفلة لخطط Enterprise فقط.",
                        "Buse AI watermark remains visible during playback & recording. Removal is locked for Enterprise White-Label plans."
                      )}
                    </span>
                  </span>
                </div>
              </div>

              {/* Interactive Dialogue Transcript */}
              <div className="xl:col-span-5 bg-white border border-[#E4E4E7] rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#09090B]">
                    {t(lang, "النص الحواري التفاعلي", "Interactive Script")}
                  </h4>
                  <button
                    type="button"
                    onClick={() => handlePlayOrResume(0)}
                    className="text-xs text-[#09090B] hover:text-[#52525B] flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t(lang, "من البداية", "From start")}</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                  {activeEpisode.lines.map((line, idx) => {
                    const isCurrent = idx === activeLineIdx;
                    return (
                      <button
                        key={line.id}
                        type="button"
                        onClick={() => handlePlayOrResume(idx)}
                        className={`w-full ${
                          lang === "ar" ? "text-right" : "text-left"
                        } rounded-xl border p-3.5 transition-colors space-y-1 ${
                          isCurrent
                            ? "bg-[#09090B] border-[#09090B] text-white"
                            : "bg-[#F8FAFC] border-[#E4E4E7] text-[#09090B] hover:bg-zinc-100"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`font-bold ${
                              isCurrent ? "text-white" : "text-[#09090B]"
                            }`}
                          >
                            {line.speakerName} · {line.roleLabel}
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              isCurrent ? "text-zinc-300" : "text-[#52525B]"
                            }`}
                          >
                            #{idx + 1}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            isCurrent ? "text-zinc-100" : "text-[#52525B]"
                          }`}
                        >
                          {line.text}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Previous Episodes Strip */}
          {episodes.length > 1 && (
            <div className="bg-white border border-[#E4E4E7] rounded-2xl p-5 space-y-2.5">
              <p className="text-xs font-medium text-[#52525B]">
                {t(lang, "حلقاتك السابقة المحفوظة", "Saved Episodes")}
              </p>
              <div className="flex flex-wrap gap-2">
                {episodes.map((ep) => (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setActiveEpisode(ep);
                      setActiveLineIdx(0);
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs transition-colors ${
                      activeEpisode?.id === ep.id
                        ? "bg-[#09090B] border-[#09090B] text-white"
                        : "bg-[#F8FAFC] border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                    }`}
                  >
                    {ep.episodeTitle} · {ep.createdAt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-10 text-center space-y-2">
          <Headphones className="w-8 h-8 text-[#09090B] mx-auto" />
          <p className="text-sm font-semibold text-[#09090B]">
            {t(lang, "لا توجد حلقة بودكاست بعد", "No podcast episode generated yet")}
          </p>
          <p className="text-xs text-[#52525B] max-w-md mx-auto">
            {t(
              lang,
              "أدخل موضوعاً أو مقالاً في الأعلى واختر الشخصيات ليقوم Buse AI بتأليف الحوار وتشغيله بأصوات متعددة.",
              "Enter a topic or article above and customize your AI hosts to generate and play a multi-voice podcast."
            )}
          </p>
        </section>
      )}
    </div>
  );
}
