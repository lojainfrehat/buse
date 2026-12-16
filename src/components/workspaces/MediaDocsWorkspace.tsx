import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Palette,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import type { AppLang, MemoryItem, SavedDocNote, VoicePersonaConfig } from "../../types";
import { postGemini } from "../../utils/api";
import { localizeVoicePersona, t } from "../../utils/i18n";

type MediaSubTab = "visual" | "storyboard" | "docs" | "voice";

interface VisualStudioResult {
  title: string;
  styleApplied: string;
  refinedPromptAr: string;
  refinedPromptEn: string;
  lighting: string;
  cameraComposition: string;
  palette: string[];
  svgMarkup: string;
}

interface StoryboardResult {
  projectTitle: string;
  consistencyChecklist: string;
  totalDuration: string;
  scenes: Array<{
    sceneNumber: number;
    timecode: string;
    shotType: string;
    visualPrompt: string;
    dialogueOrNarration: string;
    audioSfxCue: string;
    characterConsistencyNote: string;
    accentHex: string;
  }>;
}

interface MediaDocsWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  notes: SavedDocNote[];
  onSaveNotes: (notes: SavedDocNote[]) => void;
  voicePersona: VoicePersonaConfig;
  onSaveVoicePersona: (cfg: VoicePersonaConfig) => void;
  scope?: "media" | "library" | "all";
}

export function MediaDocsWorkspace({
  lang,
  memories,
  notes,
  onSaveNotes,
  voicePersona,
  onSaveVoicePersona,
  scope = "all",
}: MediaDocsWorkspaceProps) {
  const [tab, setTab] = useState<MediaSubTab>(scope === "library" ? "docs" : "visual");

  useEffect(() => {
    if (scope === "library") {
      setTab("docs");
    } else if (scope === "media" && tab === "docs") {
      setTab("visual");
    }
  }, [scope]);

  // 1. Visual & Prompt Studio
  const [visualPrompt, setVisualPrompt] = useState("");
  const [visualStyle, setVisualStyle] = useState<"واقعي" | "سينمائي" | "كرتوني">("سينمائي");
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualError, setVisualError] = useState<string | null>(null);
  const [visualResult, setVisualResult] = useState<VisualStudioResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 2. Storyboard & Character Bible
  const [characterBible, setCharacterBible] = useState(
    lang === "en"
      ? "Entrepreneur in their 30s wearing minimalist round glasses and a tailored dark blazer, calm confident expression, modern warm-lit studio background."
      : "رائد أعمال عربي في الثلاثين من عمره، يرتدي نظارة دائرية رفيعة وسترة داكنة أنيقة، ملامح هادئة وواثقة، خلفية مكتب حديث بإضاءة دافئة."
  );
  const [videoTopic, setVideoTopic] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardResult | null>(null);

  // 3. Document & File Analyzer
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [docFileName, setDocFileName] = useState("");
  const [docMimeType, setDocMimeType] = useState("text/plain");
  const [docBase64, setDocBase64] = useState<string | undefined>(undefined);
  const [docTextContent, setDocTextContent] = useState("");
  const [docInstruction, setDocInstruction] = useState(
    lang === "en"
      ? "Extract executive summary, key metrics, and actionable next steps"
      : "استخراج الملخص التنفيذي والأرقام الرئيسية وقائمة المهام"
  );
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docAnalysis, setDocAnalysis] = useState<{
    title: string;
    executiveSummary: string;
    keyDataPoints: Array<{ label: string; value: string }>;
    actionItems: string[];
  } | null>(null);
  const [docSavedFlag, setDocSavedFlag] = useState(false);

  // 4. Voice Persona Configurator
  const [voiceTestText, setVoiceTestText] = useState(
    lang === "en"
      ? "Hello, I am Buse AI. Today's action plan and scheduled reminders are ready for you."
      : "أهلاً بك، أنا Buse AI. تم تجهيز خطة عملك اليوم ومراجعة التنبيهات بنجاح."
  );
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [simQuestion, setSimQuestion] = useState("");
  const [simReply, setSimReply] = useState<string | null>(null);

  const displayVoicePersona = localizeVoicePersona(voicePersona, lang);

  useEffect(() => {
    const arBib =
      "رائد أعمال عربي في الثلاثين من عمره، يرتدي نظارة دائرية رفيعة وسترة داكنة أنيقة، ملامح هادئة وواثقة، خلفية مكتب حديث بإضاءة دافئة.";
    const enBib =
      "Entrepreneur in their 30s wearing minimalist round glasses and a tailored dark blazer, calm confident expression, modern warm-lit studio background.";
    if (characterBible === arBib || characterBible === enBib) {
      setCharacterBible(lang === "en" ? enBib : arBib);
    }

    const arDoc = "استخراج الملخص التنفيذي والأرقام الرئيسية وقائمة المهام";
    const enDoc = "Extract executive summary, key metrics, and actionable next steps";
    if (docInstruction === arDoc || docInstruction === enDoc) {
      setDocInstruction(lang === "en" ? enDoc : arDoc);
    }

    const arVoice = "أهلاً بك، أنا Buse AI. تم تجهيز خطة عملك اليوم ومراجعة التنبيهات بنجاح.";
    const enVoice = "Hello, I am Buse AI. Today's action plan and scheduled reminders are ready for you.";
    if (voiceTestText === arVoice || voiceTestText === enVoice) {
      setVoiceTestText(lang === "en" ? enVoice : arVoice);
    }
  }, [lang]);

  function copyText(id: string, value: string) {
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  async function handleGenerateVisual() {
    if (!visualPrompt.trim() || visualLoading) return;

    setVisualError(null);
    setVisualLoading(true);
    try {
      const data = await postGemini<VisualStudioResult>("/api/gemini/visual-studio", {
        lang,
        prompt: visualPrompt.trim(),
        style: visualStyle,
        memories,
      });
      setVisualResult(data);
    } catch (err) {
      setVisualError((err as Error).message);
    } finally {
      setVisualLoading(false);
    }
  }

  function handleDownloadSvg() {
    if (!visualResult?.svgMarkup) return;
    const blob = new Blob([visualResult.svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "buse-ai-visual.svg";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleGenerateStoryboard() {
    if (!characterBible.trim() || !videoTopic.trim() || storyLoading) return;

    setStoryError(null);
    setStoryLoading(true);
    try {
      const data = await postGemini<StoryboardResult>("/api/gemini/storyboard", {
        lang,
        characterBible: characterBible.trim(),
        topic: videoTopic.trim(),
        aspectRatio,
        memories,
      });
      setStoryboard(data);
    } catch (err) {
      setStoryError((err as Error).message);
    } finally {
      setStoryLoading(false);
    }
  }

  function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setDocFileName(file.name);
    setDocMimeType(file.type || "application/octet-stream");
    setDocSavedFlag(false);
    setDocError(null);

    if (
      file.type.startsWith("text/") ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".md") ||
      file.name.endsWith(".csv") ||
      file.name.endsWith(".json")
    ) {
      const reader = new FileReader();
      reader.onload = () => {
        setDocTextContent(String(reader.result || ""));
        setDocBase64(undefined);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = String(reader.result || "");
        const base64Part = resultStr.includes(",") ? resultStr.split(",")[1] : resultStr;
        setDocBase64(base64Part);
        setDocTextContent("");
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleAnalyzeDoc() {
    if ((!docBase64 && !docTextContent.trim()) || docLoading) return;

    setDocError(null);
    setDocSavedFlag(false);
    setDocLoading(true);
    try {
      const res = await postGemini<{
        title: string;
        executiveSummary: string;
        keyDataPoints: Array<{ label: string; value: string }>;
        actionItems: string[];
      }>("/api/gemini/analyze-doc", {
        lang,
        fileName: docFileName || t(lang, "مستند نصي", "Text Document"),
        mimeType: docMimeType,
        base64Data: docBase64,
        textContent: docTextContent || undefined,
        instruction: docInstruction,
        memories,
      });
      setDocAnalysis(res);
    } catch (err) {
      setDocError((err as Error).message);
    } finally {
      setDocLoading(false);
    }
  }

  function handleSaveDocToLibrary() {
    if (!docAnalysis) return;
    const newNote: SavedDocNote = {
      id: `note-${Date.now()}`,
      fileName: docFileName || t(lang, "ملاحظة محللة", "Analyzed Note"),
      title: docAnalysis.title,
      executiveSummary: docAnalysis.executiveSummary,
      keyDataPoints: docAnalysis.keyDataPoints,
      actionItems: docAnalysis.actionItems,
      savedAt: new Date().toLocaleDateString(lang === "en" ? "en-US" : "ar-EG"),
    };
    onSaveNotes([newNote, ...notes]);
    setDocSavedFlag(true);
  }

  function speakBrowserFallback(text: string) {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "en" ? "en-US" : "ar-SA";
      utterance.rate = voicePersona.pace === "هادئة" ? 0.88 : voicePersona.pace === "سريعة" ? 1.15 : 1;
      window.speechSynthesis.speak(utterance);
      return true;
    }
    return false;
  }

  async function handlePlayVoicePreview(textToSpeak: string) {
    if (!textToSpeak.trim() || voiceLoading) return;

    setVoiceLoading(true);
    setVoiceStatus(null);
    setVoiceAudioUrl(null);

    try {
      const res = await postGemini<{ audioBase64: string; mimeType: string }>("/api/gemini/tts", {
        lang,
        text: textToSpeak,
        style: `${voicePersona.toneDescription} (${voicePersona.pace})`,
        voice: voicePersona.voiceId,
      });
      const url = `data:${res.mimeType};base64,${res.audioBase64}`;
      setVoiceAudioUrl(url);
      const audio = new Audio(url);
      await audio.play().catch(() => undefined);
      setVoiceStatus(
        t(
          lang,
          `تم توليد الصوت عبر Buse AI TTS (${voicePersona.voiceId})`,
          `Audio generated via Buse AI TTS (${voicePersona.voiceId})`
        )
      );
    } catch {
      const ok = speakBrowserFallback(textToSpeak);
      setVoiceStatus(
        ok
          ? t(
              lang,
              "تم تشغيل المعاينة عبر محرك النطق المحلي للمتصفح بنجاح.",
              "Preview played via your browser's local speech synthesizer."
            )
          : t(lang, "تعذر تشغيل الصوت في هذا المتصفح.", "Audio playback is unavailable in this browser.")
      );
    } finally {
      setVoiceLoading(false);
    }
  }

  async function handleSimulateVoiceInteraction() {
    if (!simQuestion.trim() || voiceLoading) return;

    setVoiceLoading(true);
    setVoiceStatus(null);
    try {
      const chatRes = await postGemini<{ reply: string }>("/api/gemini/chat", {
        lang,
        message:
          lang === "en"
            ? `Reply concisely in your voice persona (${voicePersona.personaName} - ${voicePersona.toneDescription}) to this spoken question: ${simQuestion}`
            : `أجب بإيجاز وبصفتك الشخصية الصوتية (${voicePersona.personaName} - ${voicePersona.toneDescription}) على هذا السؤال الصوتي: ${simQuestion}`,
        memories,
      });
      setSimReply(chatRes.reply);
      setVoiceLoading(false);
      await handlePlayVoicePreview(chatRes.reply);
    } catch (err) {
      setVoiceStatus((err as Error).message);
      setVoiceLoading(false);
    }
  }

  const styleOptions: Array<{ value: "واقعي" | "سينمائي" | "كرتوني"; ar: string; en: string }> = [
    { value: "واقعي", ar: "واقعي", en: "Realistic" },
    { value: "سينمائي", ar: "سينمائي", en: "Cinematic" },
    { value: "كرتوني", ar: "كرتوني", en: "Illustrated" },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      {scope !== "library" && (
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
          <button
            type="button"
            onClick={() => setTab("visual")}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              tab === "visual"
                ? "bg-[#09090B] text-white"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
            }`}
          >
            <ImageIcon className="w-4 h-4" strokeWidth={1.5} />
            <span>{t(lang, "استوديو التصاميم والبرومبت", "Visual & Prompt Studio")}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("storyboard")}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              tab === "storyboard"
                ? "bg-[#09090B] text-white"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
            }`}
          >
            <Film className="w-4 h-4" strokeWidth={1.5} />
            <span>{t(lang, "فيديو 10 ثوانٍ ولوحة القصة", "10s Video & Storyboard")}</span>
          </button>

          {scope === "all" && (
            <button
              type="button"
              onClick={() => setTab("docs")}
              className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
                tab === "docs"
                  ? "bg-[#09090B] text-white"
                  : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
              }`}
            >
              <FileText className="w-4 h-4" strokeWidth={1.5} />
              <span>{t(lang, `محلل المستندات (${notes.length})`, `Docs Analyzer (${notes.length})`)}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setTab("voice")}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
              tab === "voice"
                ? "bg-[#09090B] text-white"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
            }`}
          >
            <Mic className="w-4 h-4" strokeWidth={1.5} />
            <span>{t(lang, "الشخصية الصوتية", "Voice Persona")}</span>
          </button>
        </div>
      )}

      {/* 1. Interactive Visual & Prompt Studio */}
      {tab === "visual" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(
                  lang,
                  "مولد المعاينة البصرية والبرومبت التفاعلي",
                  "Interactive Visual & Prompt Blueprint Studio"
                )}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "يعمل بالكامل على باقة Buse AI المجانية لتصميم معاينة رسومية (SVG) احترافية وموجهات إنتاج دقيقة حسب النمط المختار.",
                  "Runs on Buse AI's free tier to craft vector SVG art previews and production-grade art direction prompts."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={visualPrompt}
                onChange={(e) => setVisualPrompt(e.target.value)}
                placeholder={t(
                  lang,
                  "مثال: زجاجة عطر فاخرة على صخرة داكنة مع إضاءة ذهبية دافئة",
                  "e.g., Luxury perfume bottle on dark basalt stone with warm golden rim light"
                )}
                className="lg:col-span-2 bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
              />

              <div className="flex items-center gap-1.5 bg-[#F4F4F5] border border-[#E4E4E7] rounded-xl p-1">
                {styleOptions.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => setVisualStyle(st.value)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      visualStyle === st.value
                        ? "bg-[#09090B] text-white"
                        : "text-[#52525B] hover:text-[#09090B]"
                    }`}
                  >
                    {lang === "en" ? st.en : st.ar}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleGenerateVisual}
                disabled={visualLoading || !visualPrompt.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {visualLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Palette className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>{t(lang, "إنشاء المعاينة البصرية", "Generate Visual Blueprint")}</span>
              </button>
            </div>

            {visualError && (
              <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs text-[#09090B]">
                {visualError}
              </div>
            )}
          </div>

          {visualResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#09090B]">
                      {visualResult.title}
                    </h3>
                    <span className="text-xs text-[#52525B]">
                      {t(lang, `النمط: ${visualResult.styleApplied}`, `Style: ${visualResult.styleApplied}`)}
                    </span>
                  </div>
                  {visualResult.svgMarkup && (
                    <button
                      type="button"
                      onClick={handleDownloadSvg}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 text-xs text-[#09090B] font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{t(lang, "تنزيل SVG", "Download SVG")}</span>
                    </button>
                  )}
                </div>

                <div className="rounded-xl overflow-hidden border border-[#E4E4E7] bg-[#F4F4F5] aspect-[16/10] flex items-center justify-center">
                  {visualResult.svgMarkup ? (
                    <div
                      className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: visualResult.svgMarkup }}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-xs text-white p-6 text-center"
                      style={{
                        background: `linear-gradient(135deg, ${visualResult.palette[0] || "#09090B"}, ${visualResult.palette[1] || "#3F3F46"})`,
                      }}
                    >
                      {lang === "en" ? visualResult.refinedPromptEn : visualResult.refinedPromptAr}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-[#52525B]">
                    {t(lang, "لوحة الألوان:", "Color Palette:")}
                  </span>
                  {visualResult.palette.map((hex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => copyText(`hex-${i}`, hex)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E4E4E7] bg-[#F8FAFC] text-[11px] font-mono text-[#09090B] hover:border-[#09090B]"
                    >
                      <span
                        className="w-3 h-3 rounded-sm border border-[#E4E4E7]"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{copiedId === `hex-${i}` ? t(lang, "تم النسخ", "Copied") : hex}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
                <h4 className="font-display text-sm font-bold text-[#09090B]">
                  {t(lang, "مواصفات الإخراج والبرومبت الاحترافي", "Art Direction & Prompts")}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                    <div className="text-[#52525B] mb-1">{t(lang, "الإضاءة", "Lighting")}</div>
                    <div className="text-[#09090B] font-medium">{visualResult.lighting}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
                    <div className="text-[#52525B] mb-1">
                      {t(lang, "الكاميرا والتكوين", "Camera & Framing")}
                    </div>
                    <div className="text-[#09090B] font-medium">{visualResult.cameraComposition}</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#52525B] font-medium">
                      {t(lang, "الوصف المحسّن (العربية)", "Refined Prompt (Arabic)")}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText("ar-prompt", visualResult.refinedPromptAr)}
                      className="text-[#09090B] hover:text-[#52525B] font-medium flex items-center gap-1"
                    >
                      {copiedId === "ar-prompt" ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                      <span>{t(lang, "نسخ", "Copy")}</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#09090B] leading-relaxed">
                    {visualResult.refinedPromptAr}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#52525B] font-medium">Prompt Ready (English)</span>
                    <button
                      type="button"
                      onClick={() => copyText("en-prompt", visualResult.refinedPromptEn)}
                      className="text-[#09090B] hover:text-[#52525B] font-medium flex items-center gap-1"
                    >
                      {copiedId === "en-prompt" ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                      <span>{t(lang, "نسخ", "Copy")}</span>
                    </button>
                  </div>
                  <p dir="ltr" className="text-xs font-mono text-[#09090B] leading-relaxed text-left">
                    {visualResult.refinedPromptEn}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. Video Storyboard & Character Consistency */}
      {tab === "storyboard" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#09090B]">
                  {t(
                    lang,
                    "لوحة القصة وتماسك الشخصيات (6 مشاهد متزامنة)",
                    "10s Video Storyboard & Character Consistency (6 Synced Scenes)"
                  )}
                </h2>
                <p className="text-xs text-[#52525B] mt-1">
                  {t(
                    lang,
                    "حدد مواصفات الشخصية الثابتة (Character Bible) ليحافظ Buse AI على هويتها عبر 6 مشاهد متسلسلة مع المؤثرات الصوتية.",
                    "Define a Character Bible so Buse AI maintains visual consistency across 6 sequential scenes with audio cues."
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setAspectRatio("9:16")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    aspectRatio === "9:16"
                      ? "bg-[#09090B] text-white"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  9:16 TikTok / Reels
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio("16:9")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    aspectRatio === "16:9"
                      ? "bg-[#09090B] text-white"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  16:9 YouTube
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#09090B] mb-1.5">
                  {t(lang, "مواصفات الشخصية الثابتة (Character Bible)", "Character Bible")}
                </label>
                <textarea
                  rows={2}
                  value={characterBible}
                  onChange={(e) => setCharacterBible(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={videoTopic}
                  onChange={(e) => setVideoTopic(e.target.value)}
                  placeholder={t(
                    lang,
                    "موضوع الفيديو: مثال — كيف تضاعف مبيعات متجرك الإلكتروني بالذكاء الاصطناعي في 3 خطوات",
                    "Video topic: e.g., How to double online store sales with AI in 3 steps"
                  )}
                  className="flex-1 bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
                />
                <button
                  type="button"
                  onClick={handleGenerateStoryboard}
                  disabled={storyLoading || !videoTopic.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  {storyLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <Film className="w-4 h-4" strokeWidth={1.5} />
                  )}
                  <span>{t(lang, "توليد 6 مشاهد متزامنة", "Generate 6 Synced Scenes")}</span>
                </button>
              </div>
            </div>

            {storyError && (
              <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs text-[#09090B]">
                {storyError}
              </div>
            )}
          </div>

          {storyboard && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#09090B]">
                    {storyboard.projectTitle}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    {storyboard.consistencyChecklist}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#09090B] tabular-nums">
                  {t(lang, "المدة الإجمالية:", "Total Duration:")} {storyboard.totalDuration} · {aspectRatio}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {storyboard.scenes.map((scene) => (
                  <div
                    key={scene.sceneNumber}
                    className="rounded-2xl border border-[#E4E4E7] bg-white p-5 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#09090B]">
                          {t(lang, `المشهد ${scene.sceneNumber}`, `Scene ${scene.sceneNumber}`)}
                        </span>
                        <span className="font-mono text-[#52525B] tabular-nums">
                          {scene.timecode} · {scene.shotType}
                        </span>
                      </div>

                      <div className="flex justify-center bg-[#F4F4F5] border border-[#E4E4E7] rounded-xl p-3">
                        <div
                          className={`rounded-lg border border-[#E4E4E7] bg-white p-3 flex flex-col justify-between text-[11px] text-[#09090B] ${
                            aspectRatio === "9:16" ? "w-36 aspect-[9/16]" : "w-full aspect-[16/9]"
                          }`}
                        >
                          <span className="font-mono text-[10px] text-[#52525B]">
                            {aspectRatio} · {scene.shotType}
                          </span>
                          <p className="line-clamp-4 leading-relaxed text-[#09090B]">
                            {scene.visualPrompt}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="text-[#09090B] font-semibold">
                            {t(lang, "التعليق الصوتي: ", "Narration: ")}
                          </span>
                          <span className="text-[#52525B]">{scene.dialogueOrNarration}</span>
                        </div>
                        <div>
                          <span className="text-[#09090B] font-semibold">
                            {t(lang, "المؤثرات الصوتية: ", "Audio / SFX: ")}
                          </span>
                          <span className="text-[#52525B]">{scene.audioSfxCue}</span>
                        </div>
                        <div className="text-[11px] text-[#52525B] pt-2 border-t border-[#E4E4E7]">
                          {t(lang, "تطابق الشخصية: ", "Character Sync: ")}
                          {scene.characterConsistencyNote}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Document & File Analyzer */}
      {tab === "docs" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "محلل المستندات والملفات الذكي", "Smart Document & File Analyzer")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "ارفع ملف PDF أو صورة أو مستند نصي (TXT/CSV/MD) لاستخراج الملخص والبيانات الرئيسية وحفظها في مكتبة مساحة العمل.",
                  "Upload a PDF, image, or text document (TXT/CSV/MD) to extract summaries, key figures, and action items into your library."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer rounded-xl border border-dashed border-[#E4E4E7] hover:border-[#09090B] bg-[#F8FAFC] p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <Upload className="w-6 h-6 text-[#09090B]" strokeWidth={1.5} />
                <span className="text-xs font-medium text-[#09090B]">
                  {docFileName
                    ? docFileName
                    : t(lang, "اضغط لاختيار ملف (PDF / صورة / نص)", "Click to select file (PDF / Image / Text)")}
                </span>
                <span className="text-[11px] text-[#52525B]">
                  {t(lang, "أو الصق النص مباشرة في المربع المقابل", "Or paste document text directly beside")}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,image/*"
                  onChange={(e) => handleFileSelect(e.target.files?.[0])}
                  className="hidden"
                />
              </div>

              <div className="lg:col-span-2 space-y-3">
                <textarea
                  rows={3}
                  value={docTextContent}
                  onChange={(e) => {
                    setDocTextContent(e.target.value);
                    setDocBase64(undefined);
                  }}
                  placeholder={t(
                    lang,
                    "أو الصق نص التقرير أو الفاتورة أو العقد هنا للتحليل الفوري...",
                    "Or paste a report, invoice, or contract text here for instant analysis..."
                  )}
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
                />

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={docInstruction}
                    onChange={(e) => setDocInstruction(e.target.value)}
                    placeholder={t(lang, "تعليمات التحليل...", "Analysis instructions...")}
                    className="flex-1 bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
                  />
                  <button
                    type="button"
                    onClick={handleAnalyzeDoc}
                    disabled={docLoading || (!docBase64 && !docTextContent.trim())}
                    className="px-5 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    {docLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <FileText className="w-4 h-4" strokeWidth={1.5} />
                    )}
                    <span>{t(lang, "تحليل المستند", "Analyze Document")}</span>
                  </button>
                </div>
              </div>
            </div>

            {docError && (
              <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs text-[#09090B]">
                {docError}
              </div>
            )}
          </div>

          {docAnalysis && (
            <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-[#09090B]">
                  {docAnalysis.title}
                </h3>
                <button
                  type="button"
                  onClick={handleSaveDocToLibrary}
                  disabled={docSavedFlag}
                  className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:bg-[#F4F4F5] disabled:text-[#52525B] text-white text-xs font-medium flex items-center gap-2 transition-colors"
                >
                  <BookmarkPlus className="w-4 h-4" strokeWidth={1.5} />
                  <span>
                    {docSavedFlag
                      ? t(lang, "تم الحفظ في المكتبة", "Saved to Library")
                      : t(lang, "حفظ في مكتبة مساحة العمل", "Save to Library")}
                  </span>
                </button>
              </div>

              <p className="text-sm text-[#52525B] leading-relaxed">
                {docAnalysis.executiveSummary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-4 space-y-2">
                  <h4 className="text-xs font-semibold text-[#09090B]">
                    {t(lang, "البيانات المستخرجة", "Extracted Key Data")}
                  </h4>
                  <div className="divide-y divide-[#E4E4E7]">
                    {docAnalysis.keyDataPoints.map((pt, i) => (
                      <div key={i} className="py-2 flex items-center justify-between text-xs gap-3">
                        <span className="text-[#52525B]">{pt.label}</span>
                        <span className="font-mono text-[#09090B] font-medium tabular-nums">
                          {pt.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-4 space-y-2">
                  <h4 className="text-xs font-semibold text-[#09090B]">
                    {t(lang, "خطوات العمل المقترحة", "Suggested Action Items")}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#52525B] list-disc list-inside">
                    {docAnalysis.actionItems.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Saved Notes Library */}
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              {t(
                lang,
                `مكتبة الملاحظات المحفوظة (${notes.length})`,
                `Saved Notes Library (${notes.length})`
              )}
            </h3>
            {notes.length === 0 ? (
              <p className="text-xs text-[#52525B]">
                {t(
                  lang,
                  "لم تحفظ أي ملاحظات مستندات بعد. قم بتحليل ملف ثم اضغط «حفظ في مكتبة مساحة العمل».",
                  "No saved document notes yet. Analyze a file above and click Save to Library."
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#09090B]">{n.title}</div>
                        <div className="text-[11px] text-[#52525B]">
                          {n.fileName} · {n.savedAt}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSaveNotes(notes.filter((item) => item.id !== n.id))}
                        aria-label={t(lang, "حذف الملاحظة", "Delete note")}
                        className="p-1.5 rounded text-[#52525B] hover:text-[#09090B]"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                    <p className="text-xs text-[#52525B] line-clamp-3">{n.executiveSummary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Live Voice Persona Configurator */}
      {tab === "voice" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "تخصيص الشخصية الصوتية للوكيل", "Agent Voice Persona Settings")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "اضبط نبرة الصوت، اسم الشخصية، وسرعة الإلقاء ليستخدمها Buse AI في التفاعل الصوتي.",
                  "Customize voice tone, persona name, and speaking pace used by Buse AI."
                )}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "اسم الشخصية الصوتية", "Voice Persona Name")}
                </label>
                <input
                  type="text"
                  value={displayVoicePersona.personaName}
                  onChange={(e) =>
                    onSaveVoicePersona({ ...voicePersona, personaName: e.target.value })
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#52525B] mb-1">
                    {t(lang, "بصمة الصوت (Voice)", "Voice Timbre")}
                  </label>
                  <select
                    value={voicePersona.voiceId}
                    onChange={(e) =>
                      onSaveVoicePersona({
                        ...voicePersona,
                        voiceId: e.target.value as VoicePersonaConfig["voiceId"],
                      })
                    }
                    className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                  >
                    <option value="Kore">{t(lang, "Kore (واضحة دافئة)", "Kore (Clear Warm)")}</option>
                    <option value="Puck">{t(lang, "Puck (حيوية سريعة)", "Puck (Upbeat)")}</option>
                    <option value="Charon">{t(lang, "Charon (رزينة عميقة)", "Charon (Deep Steady)")}</option>
                    <option value="Fenrir">{t(lang, "Fenrir (حاسمة قوية)", "Fenrir (Assertive)")}</option>
                    <option value="Zephyr">{t(lang, "Zephyr (هادئة ودودة)", "Zephyr (Calm Friendly)")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#52525B] mb-1">
                    {t(lang, "سرعة الإلقاء", "Speaking Pace")}
                  </label>
                  <select
                    value={voicePersona.pace}
                    onChange={(e) =>
                      onSaveVoicePersona({
                        ...voicePersona,
                        pace: e.target.value as VoicePersonaConfig["pace"],
                      })
                    }
                    className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                  >
                    <option value="هادئة">{t(lang, "هادئة", "Calm")}</option>
                    <option value="متوازنة">{t(lang, "متوازنة", "Balanced")}</option>
                    <option value="سريعة">{t(lang, "سريعة", "Fast")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#52525B] mb-1">
                  {t(lang, "وصف النبرة والأسلوب", "Tone & Style Description")}
                </label>
                <textarea
                  rows={3}
                  value={displayVoicePersona.toneDescription}
                  onChange={(e) =>
                    onSaveVoicePersona({ ...voicePersona, toneDescription: e.target.value })
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
            <div className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#09090B]">
                {t(lang, "اختبار النطق المباشر", "Live Speech Test")}
              </h3>
              <textarea
                rows={2}
                value={voiceTestText}
                onChange={(e) => setVoiceTestText(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
              />
              <button
                type="button"
                onClick={() => handlePlayVoicePreview(voiceTestText)}
                disabled={voiceLoading || !voiceTestText.trim()}
                className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2 transition-colors"
              >
                {voiceLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Volume2 className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>{t(lang, "تشغيل المعاينة الصوتية", "Play Voice Preview")}</span>
              </button>

              {voiceAudioUrl && (
                <audio controls src={voiceAudioUrl} className="w-full h-10 mt-2" />
              )}
            </div>

            <div className="pt-4 border-t border-[#E4E4E7] space-y-3">
              <h3 className="font-display text-sm font-bold text-[#09090B]">
                {t(
                  lang,
                  `محاكاة حوار صوتي مع ${displayVoicePersona.personaName}`,
                  `Simulate Voice Dialogue with ${displayVoicePersona.personaName}`
                )}
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={simQuestion}
                  onChange={(e) => setSimQuestion(e.target.value)}
                  placeholder={t(
                    lang,
                    "اسأل الوكيل شفهياً: ما أولويتي اليوم؟",
                    "Ask verbally: What is my top priority today?"
                  )}
                  className="flex-1 bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
                />
                <button
                  type="button"
                  onClick={handleSimulateVoiceInteraction}
                  disabled={voiceLoading || !simQuestion.trim()}
                  className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Mic className="w-4 h-4" strokeWidth={1.5} />
                  <span>{t(lang, "تحدث", "Speak")}</span>
                </button>
              </div>

              {simReply && (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] text-xs text-[#09090B] leading-relaxed">
                  {simReply}
                </div>
              )}

              {voiceStatus && <p className="text-xs text-[#52525B]">{voiceStatus}</p>}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
