import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  AudioLines,
  Brain,
  Calculator,
  CheckSquare,
  Feather,
  FileUp,
  Gamepad2,
  Loader2,
  MessageSquare,
  Mic,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Shirt,
  Square,
  Target,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type {
  AppLang,
  BrandVoiceProfile,
  ChatMessage,
  ConnectorItem,
  CustomToolDefinition,
  CustomToolResult,
  GoalPlan,
  MemoryItem,
  PendingApprovalItem,
  ResearchComparison,
  WorkspaceId,
} from "../../types";
import { postGemini } from "../../utils/api";
import { t } from "../../utils/i18n";
import { safelyEvaluateCustomTool } from "../../utils/safeEval";

export type AgentSubMode = "chat" | "goals" | "tool" | "research";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

interface AgentWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  connectors: ConnectorItem[];
  goals: GoalPlan[];
  onSaveGoals: (goals: GoalPlan[]) => void;
  onAddApproval: (item: Omit<PendingApprovalItem, "id" | "status" | "createdAt">) => void;
  onNavigate: (ws: WorkspaceId) => void;
  onOpenGameMaker?: () => void;
  brandVoice: BrandVoiceProfile | null;
  useBrandVoice: boolean;
  onToggleBrandVoice: () => void;
  onAwardXp: (amount: number, reason: string) => void;
  newChatNonce?: number;
  initialMode?: AgentSubMode;
  modeRequestNonce?: number;
}

export function AgentWorkspace({
  lang,
  memories,
  connectors,
  goals,
  onSaveGoals,
  onAddApproval,
  onNavigate,
  onOpenGameMaker,
  brandVoice,
  useBrandVoice,
  onToggleBrandVoice,
  onAwardXp,
  newChatNonce = 0,
  initialMode = "chat",
  modeRequestNonce = 0,
}: AgentWorkspaceProps) {
  const [mode, setMode] = useState<AgentSubMode>(initialMode);

  // Chat State (starts empty so New Chat renders centered hero stage)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [deepThink, setDeepThink] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseInputBeforeSpeechRef = useRef<string>("");
  const plusMenuRef = useRef<HTMLDivElement | null>(null);

  // Goal Tracker State
  const [goalInput, setGoalInput] = useState("");
  const [goalTimeframe, setGoalTimeframe] = useState("30 يوماً");
  const [goalLoading, setGoalLoading] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);

  // Custom Tool Builder State
  const [toolPrompt, setToolPrompt] = useState("");
  const [toolLoading, setToolLoading] = useState(false);
  const [toolError, setToolError] = useState<string | null>(null);
  const [generatedTool, setGeneratedTool] = useState<CustomToolDefinition | null>(null);
  const [toolValues, setToolValues] = useState<Record<string, string>>({});
  const [toolResult, setToolResult] = useState<CustomToolResult | null>(null);
  const [toolEvalError, setToolEvalError] = useState<string | null>(null);

  // Smart Research State
  const [researchQuery, setResearchQuery] = useState("");
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<ResearchComparison | null>(null);

  useEffect(() => {
    if (newChatNonce > 0) {
      setMode("chat");
      setMessages([]);
      setChatInput("");
      setChatError(null);
      setPlusMenuOpen(false);
    }
  }, [newChatNonce]);

  useEffect(() => {
    if (modeRequestNonce > 0) {
      setMode(initialMode);
    }
  }, [modeRequestNonce, initialMode]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    }
    if (plusMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
  }, [plusMenuOpen]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop error on language change
      }
      setListening(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const connectedNames = connectors.filter((c) => c.connected).map((c) => c.name);

  function toggleVoiceDictation() {
    setSpeechNote(null);
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setSpeechNote(
        t(
          lang,
          "متصفحك لا يدعم ميزة التعرف على الصوت (Web Speech API). جرّب متصفح Chrome أو Edge أو اكتب رسالتك مباشرة.",
          "Speech recognition (Web Speech API) is not supported in this browser. Please try Chrome or Edge, or type your message directly."
        )
      );
      return;
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = lang === "en" ? "en-US" : "ar-SA";
      rec.interimResults = true;
      rec.continuous = true;
      baseInputBeforeSpeechRef.current = chatInput.trim();

      rec.onresult = (event) => {
        const spokenParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript;
          if (piece) spokenParts.push(piece.trim());
        }
        const spokenText = spokenParts.join(" ").trim();
        const prefix = baseInputBeforeSpeechRef.current;
        setChatInput(prefix && spokenText ? `${prefix} ${spokenText}` : spokenText || prefix);
      };

      rec.onerror = (ev) => {
        setListening(false);
        const code = ev?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setSpeechNote(
            t(
              lang,
              "تم حظر صلاحية الميكروفون. يرجى السماح بالوصول للميكروفون من إعدادات المتصفح ثم المحاولة مجدداً.",
              "Microphone access is blocked. Please allow microphone permissions in your browser settings and try again."
            )
          );
        } else if (code === "audio-capture") {
          setSpeechNote(
            t(
              lang,
              "لم يتم العثور على ميكروفون متصل بجهازك. تأكد من توصيل الميكروفون ثم أعد المحاولة.",
              "No microphone was detected on your device. Please connect a microphone and try again."
            )
          );
        } else if (code === "no-speech") {
          setSpeechNote(
            t(
              lang,
              "لم يتم التقاط أي صوت. يرجى التحدث بوضوح قرب الميكروفون.",
              "No speech was detected. Please speak clearly near your microphone."
            )
          );
        } else if (code === "network") {
          setSpeechNote(
            t(
              lang,
              "تعذر الاتصال بخدمة التعرف الصوتي في المتصفح. تحقق من اتصال الإنترنت.",
              "Network error while connecting to browser speech recognition. Check your connection."
            )
          );
        } else if (code !== "aborted") {
          setSpeechNote(
            t(
              lang,
              "تعذر التقاط الصوت من الميكروفون حالياً. يرجى المحاولة مرة أخرى.",
              "Could not capture microphone input right now. Please try again."
            )
          );
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setSpeechNote(
        t(
          lang,
          "تعذر تشغيل الميكروفون. تأكد من منح المتصفح إذن الوصول للميكروفون.",
          "Unable to start the microphone. Please check that browser microphone permissions are allowed."
        )
      );
    }
  }

  async function handleSendChat(customPrompt?: string) {
    const rawText = (customPrompt ?? chatInput).trim();
    if (!rawText || chatLoading) return;

    setChatError(null);
    setPlusMenuOpen(false);
    setSpeechNote(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: rawText,
      timestamp: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!customPrompt) setChatInput("");
    setChatLoading(true);

    const effectivePrompt = deepThink
      ? lang === "en"
        ? `${rawText}\n\n[Agent directive: Use deep systematic reasoning and provide a rigorous step-by-step analysis with alternatives, risks, and a final recommendation.]`
        : `${rawText}\n\n[ملاحظة للوكيل: استخدم نمط التفكير العميق المنهجي وقدّم تحليلاً دقيقاً خطوة بخطوة مع البدائل والمخاطر والتوصية النهائية.]`
      : rawText;

    try {
      const res = await postGemini<{
        reply: string;
        usedMemoryKeys?: string[];
        suggestedApproval?: {
          type: "email" | "social_post" | "call";
          title: string;
          description: string;
          recipientOrChannel: string;
        } | null;
      }>("/api/gemini/chat", {
        message: effectivePrompt,
        history: nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        memories,
        connectors: connectedNames,
        brandVoiceDirective:
          useBrandVoice && brandVoice ? brandVoice.systemDirective : undefined,
      });

      let approvalCreatedTitle: string | undefined;
      if (res.suggestedApproval) {
        onAddApproval(res.suggestedApproval);
        approvalCreatedTitle = res.suggestedApproval.title;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          timestamp: new Date().toLocaleTimeString(lang === "en" ? "en-US" : "ar-EG", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          usedMemoryKeys: res.usedMemoryKeys,
          approvalCreatedTitle,
        },
      ]);
    } catch (err) {
      setChatError((err as Error).message);
    } finally {
      setChatLoading(false);
    }
  }

  async function handleGenerateGoal() {
    if (!goalInput.trim() || goalLoading) return;

    setGoalError(null);
    setGoalLoading(true);
    try {
      const data = await postGemini<{
        goalTitle: string;
        strategySummary: string;
        steps: Array<{
          title: string;
          detail: string;
          dueLabel: string;
          priority: "عالية" | "متوسطة" | "منخفضة";
        }>;
        followUpRules: string[];
      }>("/api/gemini/goals", {
        goal: goalInput.trim(),
        timeframe: goalTimeframe,
        memories,
      });

      const newPlan: GoalPlan = {
        id: `goal-${Date.now()}`,
        goalTitle: data.goalTitle,
        strategySummary: data.strategySummary,
        steps: data.steps.map((s, idx) => ({
          ...s,
          id: `step-${Date.now()}-${idx}`,
          completed: false,
        })),
        followUpRules: data.followUpRules,
        createdAt: t(lang, "اليوم", "Today"),
      };

      onSaveGoals([newPlan, ...goals]);
      setGoalInput("");
      onAwardXp(25, t(lang, "تقسيم هدف استراتيجي", "Broke down a goal"));
    } catch (err) {
      setGoalError((err as Error).message);
    } finally {
      setGoalLoading(false);
    }
  }

  function toggleGoalStep(goalId: string, stepId: string) {
    let newlyCompleted = false;
    const updated = goals.map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        steps: g.steps.map((s) => {
          if (s.id !== stepId) return s;
          if (!s.completed) newlyCompleted = true;
          return { ...s, completed: !s.completed };
        }),
      };
    });
    onSaveGoals(updated);
    if (newlyCompleted) {
      onAwardXp(15, t(lang, "إنجاز خطوة من الهدف", "Completed goal step"));
    }
  }

  function deleteGoal(goalId: string) {
    onSaveGoals(goals.filter((g) => g.id !== goalId));
  }

  async function handleBuildTool() {
    if (!toolPrompt.trim() || toolLoading) return;

    setToolError(null);
    setToolEvalError(null);
    setToolResult(null);
    setToolLoading(true);

    try {
      const def = await postGemini<CustomToolDefinition>("/api/gemini/tool-builder", {
        description: toolPrompt.trim(),
        memories,
      });

      const initialVals: Record<string, string> = {};
      for (const inp of def.inputs) {
        initialVals[inp.name] = inp.defaultValue ?? "";
      }
      setGeneratedTool(def);
      setToolValues(initialVals);

      const evalOutcome = safelyEvaluateCustomTool(def.jsBody, def.inputs, initialVals);
      if (evalOutcome.ok) {
        setToolResult(evalOutcome.result);
      } else {
        setToolEvalError(evalOutcome.error);
      }
      onAwardXp(30, t(lang, "بناء أداة مخصصة", "Built custom tool"));
    } catch (err) {
      setToolError((err as Error).message);
    } finally {
      setToolLoading(false);
    }
  }

  function handleRunTool() {
    if (!generatedTool) return;
    setToolEvalError(null);
    const outcome = safelyEvaluateCustomTool(generatedTool.jsBody, generatedTool.inputs, toolValues);
    if (outcome.ok) {
      setToolResult(outcome.result);
    } else {
      setToolEvalError(outcome.error);
    }
  }

  async function handleRunResearch() {
    if (!researchQuery.trim() || researchLoading) return;

    setResearchError(null);
    setResearchLoading(true);
    try {
      const data = await postGemini<ResearchComparison>("/api/gemini/research", {
        query: researchQuery.trim(),
        memories,
      });
      setResearchResult(data);
      onAwardXp(20, t(lang, "إعداد مقارنة ذكية", "Completed smart research"));
    } catch (err) {
      setResearchError((err as Error).message);
    } finally {
      setResearchLoading(false);
    }
  }

  const pillComposer = (
    <div className="w-full max-w-2xl mx-auto relative">
      {plusMenuOpen && (
        <div
          ref={plusMenuRef}
          className={`absolute bottom-full mb-2.5 ${
            lang === "ar" ? "right-0" : "left-0"
          } w-64 rounded-2xl border border-[#E5E5E5] bg-white shadow-lg p-1.5 z-30 space-y-0.5`}
        >
          <button
            type="button"
            onClick={() => {
              setPlusMenuOpen(false);
              onNavigate("closet");
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-xs text-[#09090B] flex items-center gap-2.5 transition-colors"
          >
            <Shirt className="w-4 h-4 text-[#52525B]" strokeWidth={1.5} />
            <span>{t(lang, "رفع ملابس للخزانة الذكية", "Upload Clothes to Closet")}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlusMenuOpen(false);
              onNavigate("closet");
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-xs text-[#09090B] flex items-center gap-2.5 transition-colors"
          >
            <UserRound className="w-4 h-4 text-[#52525B]" strokeWidth={1.5} />
            <span>{t(lang, "رفع صورة شخصية للمجسم", "Upload Personal Photo")}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlusMenuOpen(false);
              onNavigate("library");
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-xs text-[#09090B] flex items-center gap-2.5 transition-colors"
          >
            <FileUp className="w-4 h-4 text-[#52525B]" strokeWidth={1.5} />
            <span>{t(lang, "رفع مستند أو ملف PDF", "Upload PDF / Document")}</span>
          </button>

          {onOpenGameMaker && (
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                onOpenGameMaker();
              }}
              className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-xs text-[#09090B] flex items-center gap-2.5 transition-colors"
            >
              <Gamepad2 className="w-4 h-4 text-[#52525B]" strokeWidth={1.5} />
              <span>{t(lang, "صانع الألعاب الفوري (AAA Games)", "Instant AI Game Maker")}</span>
            </button>
          )}
        </div>
      )}

      {listening && (
        <div className="mb-2 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600" />
            </span>
            <span>
              {t(
                lang,
                "جارٍ التسجيل والاستماع (ar-SA) — اضغط الميكروفون للإيقاف",
                "Recording & transcribing (en-US) — Tap mic to stop"
              )}
            </span>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendChat();
        }}
        className={`w-full rounded-full border bg-white shadow-sm px-2.5 py-2 flex items-center gap-2 transition-colors ${
          listening
            ? "border-red-400 ring-2 ring-red-500/15"
            : "border-[#E5E5E5] focus-within:border-[#09090B]/40"
        }`}
      >
        {/* Start (+) Upload Menu Button */}
        <button
          type="button"
          onClick={() => setPlusMenuOpen((prev) => !prev)}
          aria-label={t(lang, "إضافة ملفات أو صور", "Add photos or documents")}
          className="w-9 h-9 rounded-full hover:bg-zinc-100 text-[#09090B] flex items-center justify-center shrink-0 transition-colors"
        >
          <Plus className="w-[18px] h-[18px]" strokeWidth={1.5} />
        </button>

        {/* Text Input */}
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={
            listening
              ? t(lang, "تحدث الآن باللغة العربية...", "Speak now in English...")
              : t(lang, "اسأل Buse AI أي شيء...", "Ask Buse AI anything...")
          }
          className="flex-1 min-w-0 bg-transparent px-1.5 py-1.5 text-sm text-[#09090B] placeholder:text-[#52525B]/65 focus:outline-none"
        />

        {/* End Controls: Deep Think + Mic + Solid Black Send/Audio Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setDeepThink((prev) => !prev)}
            className={`px-3 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              deepThink
                ? "border-[#09090B] bg-[#09090B] text-white"
                : "border-[#E5E5E5] bg-[#F9F9F9] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
            }`}
          >
            <Brain className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t(lang, "تفكير عميق", "Think")}</span>
          </button>

          <button
            type="button"
            onClick={toggleVoiceDictation}
            aria-label={
              listening
                ? t(lang, "إيقاف التسجيل الصوتي", "Stop voice recording")
                : t(lang, "الإملاء الصوتي", "Voice dictation")
            }
            aria-pressed={listening}
            className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              listening
                ? "bg-red-50 text-red-600 border border-red-500"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
            }`}
          >
            {listening && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-red-500/30 animate-ping"
              />
            )}
            <Mic className="relative w-[18px] h-[18px]" strokeWidth={1.5} />
            {listening && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border-2 border-white animate-pulse"
              />
            )}
          </button>

          <button
            type={chatInput.trim() ? "submit" : "button"}
            onClick={() => {
              if (!chatInput.trim()) {
                toggleVoiceDictation();
              }
            }}
            disabled={chatLoading}
            aria-label={
              chatInput.trim()
                ? t(lang, "إرسال الرسالة", "Send message")
                : listening
                ? t(lang, "إيقاف التسجيل الصوتي", "Stop voice input")
                : t(lang, "تحدث الآن", "Start voice input")
            }
            className={`w-9 h-9 rounded-full disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors ${
              !chatInput.trim() && listening
                ? "bg-red-600 hover:bg-red-700"
                : "bg-black hover:bg-zinc-800"
            }`}
          >
            {chatLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
            ) : chatInput.trim() ? (
              <ArrowUp className="w-[18px] h-[18px]" strokeWidth={1.75} />
            ) : (
              <AudioLines className="w-[18px] h-[18px]" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </form>

      {speechNote && (
        <div
          role="alert"
          className="mt-2.5 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
        >
          <span>{speechNote}</span>
          <button
            type="button"
            onClick={() => setSpeechNote(null)}
            aria-label={t(lang, "إغلاق التنبيه", "Dismiss alert")}
            className="p-0.5 rounded hover:bg-red-100 text-red-700 shrink-0"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}
    </div>
  );

  // Subtle Mode Switcher when not on fresh centered hero (or bottom chips when on hero)
  const modeBar = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => setMode("chat")}
        className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
          mode === "chat"
            ? "border-[#09090B] bg-[#09090B] text-white"
            : "border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50"
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{t(lang, "المحادثة", "Chat")}</span>
      </button>

      <button
        type="button"
        onClick={() => setMode("goals")}
        className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
          mode === "goals"
            ? "border-[#09090B] bg-[#09090B] text-white"
            : "border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50"
        }`}
      >
        <Target className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{t(lang, "تقسيم هدف كبير", "Goal Tracker")}</span>
      </button>

      <button
        type="button"
        onClick={() => setMode("tool")}
        className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
          mode === "tool"
            ? "border-[#09090B] bg-[#09090B] text-white"
            : "border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50"
        }`}
      >
        <Calculator className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{t(lang, "بناء أداة مخصصة", "Tool Builder")}</span>
      </button>

      <button
        type="button"
        onClick={() => setMode("research")}
        className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
          mode === "research"
            ? "border-[#09090B] bg-[#09090B] text-white"
            : "border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50"
        }`}
      >
        <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{t(lang, "مقارنة الأسعار والبحث", "Price Research")}</span>
      </button>

      {brandVoice ? (
        <button
          type="button"
          onClick={onToggleBrandVoice}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors ${
            useBrandVoice
              ? "border-[#09090B] bg-zinc-100 text-[#09090B]"
              : "border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50"
          }`}
        >
          <Feather className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>
            {t(lang, "اكتب بأسلوبي الخاص", "My Brand Voice")}
            {useBrandVoice ? " · ✓" : ""}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate("business")}
          className="px-3.5 py-1.5 rounded-full border border-[#E5E5E5] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-50 text-xs font-medium flex items-center gap-1.5 transition-colors"
        >
          <Feather className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>{t(lang, "استنساخ أسلوبي", "Clone Voice")}</span>
        </button>
      )}
    </div>
  );

  // Clean Centered Hero Stage (New Chat)
  if (mode === "chat" && messages.length === 0) {
    return (
      <div className="min-h-[calc(100vh-11rem)] flex flex-col items-center justify-center px-2 py-8">
        <div className="w-full max-w-2xl space-y-6 text-center">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B]">
            {t(lang, "بماذا تفكر اليوم؟", "What's on your mind today?")}
          </h1>

          {pillComposer}

          {chatError && (
            <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs font-medium text-[#09090B]">
              {chatError}
            </div>
          )}

          {/* Subtle Mode & Quick Starter Actions */}
          <div className="pt-2 space-y-3">
            {modeBar}

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#52525B]">
              <button
                type="button"
                onClick={() =>
                  handleSendChat(
                    lang === "en"
                      ? "Suggest a business trip plan to Dubai based on the travel preferences in my memory"
                      : "اقترح لي خطة رحلة عمل إلى دبي بناءً على تفضيلات السفر في ذاكرتي"
                  )
                }
                className="px-3 py-1.5 rounded-lg hover:bg-zinc-100 text-[#52525B] hover:text-[#09090B] transition-colors"
              >
                {t(lang, "خطة سفر وفق ذاكرتي", "Travel plan via memory")}
              </button>
              <span aria-hidden="true" className="text-zinc-300">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  handleSendChat(
                    lang === "en"
                      ? "I want to send an email to our supplier to negotiate a 15% discount on this order"
                      : "أريد إرسال بريد إلكتروني إلى المورد للتفاوض على خصم 15% على الطلبية"
                  )
                }
                className="px-3 py-1.5 rounded-lg hover:bg-zinc-100 text-[#52525B] hover:text-[#09090B] transition-colors"
              >
                {t(lang, "مسودة بريد عبر بوابة الأمان", "Draft email via safety gate")}
              </button>
              {onOpenGameMaker && (
                <>
                  <span aria-hidden="true" className="text-zinc-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenGameMaker}
                    className="px-3 py-1.5 rounded-lg hover:bg-zinc-100 text-[#52525B] hover:text-[#09090B] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Gamepad2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{t(lang, "صانع الألعاب الفوري", "Instant AI Game Maker")}</span>
                  </button>
                </>
              )}
              <span aria-hidden="true" className="text-zinc-300">
                ·
              </span>
              <span className="text-[11px] text-[#52525B]/80">
                {t(
                  lang,
                  `الذاكرة النشطة: ${memories.length} · التطبيقات المتصلة: ${connectedNames.length}`,
                  `Memory: ${memories.length} · Connectors: ${connectedNames.length}`
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Compact Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#E5E5E5]">
        {modeBar}
        {mode === "chat" && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setChatError(null);
            }}
            className="text-xs text-[#52525B] hover:text-[#09090B] transition-colors"
          >
            {t(lang, "محادثة جديدة", "Clear thread")}
          </button>
        )}
      </div>

      {/* Mode 1: Active Chat Thread */}
      {mode === "chat" && (
        <section className="flex flex-col min-h-[calc(100vh-14rem)] max-w-3xl mx-auto w-full justify-between gap-6">
          <div className="space-y-5 flex-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#F4F4F5] text-[#09090B]"
                      : "bg-white text-[#09090B]"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-[#09090B]">{msg.content}</p>

                  {msg.usedMemoryKeys && msg.usedMemoryKeys.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#E5E5E5] text-xs text-[#52525B]">
                      {t(lang, "استخدم الذاكرة:", "Used memory:")} {msg.usedMemoryKeys.join(" · ")}
                    </div>
                  )}

                  {msg.approvalCreatedTitle && (
                    <div className="mt-3 p-3 rounded-xl bg-[#F9F9F9] border border-[#E5E5E5] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-[#09090B] font-medium">
                        <ShieldAlert className="w-4 h-4 text-[#09090B] shrink-0" strokeWidth={1.5} />
                        <span>
                          {t(lang, "تم إنشاء طلب موافقة أمنية:", "Security approval created:")}{" "}
                          {msg.approvalCreatedTitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate("security")}
                        className="text-xs font-semibold text-[#09090B] underline underline-offset-4 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>{t(lang, "مراجعة الطلب", "Review")}</span>
                        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-[#52525B] mt-1 px-1">{msg.timestamp}</span>
              </div>
            ))}

            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-[#52525B] px-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#09090B]" strokeWidth={1.5} />
                <span>{t(lang, "يفكر Buse AI ويراجع ذاكرتك...", "Buse AI is thinking...")}</span>
              </div>
            )}
          </div>

          <div className="sticky bottom-3 space-y-2 bg-white/90 backdrop-blur-sm pt-2">
            {chatError && (
              <div className="max-w-2xl mx-auto px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs font-medium text-[#09090B]">
                {chatError}
              </div>
            )}
            {pillComposer}
          </div>
        </section>
      )}

      {/* Mode 2: Goal Tracker */}
      {mode === "goals" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "تقسيم هدف كبير (Goal Tracker)", "Goal Tracker & Breakdown")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "أدخل هدفاً طموحاً ليقوم Buse AI بتفكيكه إلى خطوات تنفيذية بمربعات إنجاز وقواعد متابعة استباقية.",
                  "Enter an ambitious goal and Buse AI will break it down into actionable steps with progress tracking."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder={t(
                  lang,
                  "مثال: إطلاق متجر عطور إلكتروني وتحقيق أول 50 مبيعة",
                  "e.g., Launch an online skincare store and reach first 50 orders"
                )}
                className="md:col-span-2 bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
              />
              <select
                value={goalTimeframe}
                onChange={(e) => setGoalTimeframe(e.target.value)}
                className="bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                <option value="7 أيام">{t(lang, "7 أيام", "7 days")}</option>
                <option value="14 يوماً">{t(lang, "14 يوماً", "14 days")}</option>
                <option value="30 يوماً">{t(lang, "30 يوماً", "30 days")}</option>
                <option value="90 يوماً">{t(lang, "90 يوماً", "90 days")}</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateGoal}
                disabled={goalLoading || !goalInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {goalLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>{t(lang, "إنشاء خطة الهدف", "Generate Plan")}</span>
              </button>
            </div>

            {goalError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {goalError}
              </div>
            )}
          </div>

          {goals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#09090B]">
                {t(lang, "لا توجد أهداف نشطة بعد", "No active projects or goals yet")}
              </p>
              <p className="text-xs text-[#52525B]">
                {t(
                  lang,
                  "اكتب هدفك أعلاه أو جرّب: «تنظيم رحلة عمل وحجز الفنادق بأقل تكلفة»",
                  "Type your goal above to generate a step-by-step plan."
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {goals.map((plan) => {
                const completedCount = plan.steps.filter((s) => s.completed).length;
                const pct =
                  plan.steps.length > 0
                    ? Math.round((completedCount / plan.steps.length) * 100)
                    : 0;

                return (
                  <div
                    key={plan.id}
                    className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h3 className="font-display text-base font-bold text-[#09090B]">
                          {plan.goalTitle}
                        </h3>
                        <p className="text-xs text-[#52525B]">{plan.strategySummary}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-left">
                          <span className="font-mono text-sm font-bold text-[#09090B] tabular-nums">
                            {pct}%
                          </span>
                          <span className="text-xs text-[#52525B] mr-1.5 tabular-nums">
                            ({completedCount}/{plan.steps.length})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteGoal(plan.id)}
                          aria-label={t(lang, "حذف الخطة", "Delete plan")}
                          className="p-2 rounded-xl text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
                      <div
                        className="h-full bg-[#09090B] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-[#F8FAFC]">
                      {plan.steps.map((step) => (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => toggleGoalStep(plan.id, step.id)}
                          className={`w-full ${
                            lang === "ar" ? "text-right" : "text-left"
                          } px-4 py-3 flex items-start gap-3 hover:bg-zinc-100 transition-colors`}
                        >
                          {step.completed ? (
                            <CheckSquare className="w-5 h-5 text-[#09090B] shrink-0 mt-0.5" strokeWidth={1.5} />
                          ) : (
                            <Square className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" strokeWidth={1.5} />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`text-sm font-medium ${
                                  step.completed ? "line-through text-zinc-400" : "text-[#09090B]"
                                }`}
                              >
                                {step.title}
                              </span>
                              <span className="text-xs text-[#52525B]">
                                {step.dueLabel} ·{" "}
                                {t(
                                  lang,
                                  `أولوية ${step.priority}`,
                                  `${
                                    step.priority === "عالية"
                                      ? "High"
                                      : step.priority === "متوسطة"
                                        ? "Medium"
                                        : step.priority === "منخفضة"
                                          ? "Low"
                                          : step.priority
                                  } priority`
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-[#52525B] mt-1">{step.detail}</p>
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="pt-2">
                      <p className="text-xs font-semibold text-[#09090B] mb-1.5">
                        {t(lang, "قواعد المتابعة الاستباقية للوكيل:", "Proactive follow-up rules:")}
                      </p>
                      <ul className="space-y-1 text-xs text-[#52525B] list-disc list-inside">
                        {plan.followUpRules.map((rule, i) => (
                          <li key={i}>{rule}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mode 3: Custom Tool Builder */}
      {mode === "tool" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "بناء أداة مخصصة على الطائر (Custom Tool Builder)", "Custom Tool Builder")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "صف أي حاسبة أو أداة منطق أعمال، وسيقوم Buse AI بكتابة دالة JavaScript آمنة وتوليد نموذج تفاعلي لتشغيلها فوراً.",
                  "Describe any calculator or business logic tool and Buse AI will generate a safe live form immediately."
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={toolPrompt}
                onChange={(e) => setToolPrompt(e.target.value)}
                placeholder={t(
                  lang,
                  "مثال: حاسبة صافي ربح المنتج في Shopify بعد عمولة الدفع 2.9% والشحن وضريبة 15%",
                  "e.g., Shopify product net profit calculator after 2.9% payment fee, shipping, and 15% tax"
                )}
                className="flex-1 bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
              />
              <button
                type="button"
                onClick={handleBuildTool}
                disabled={toolLoading || !toolPrompt.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {toolLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Calculator className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>{t(lang, "بناء الأداة", "Build Tool")}</span>
              </button>
            </div>

            {toolError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {toolError}
              </div>
            )}
          </div>

          {generatedTool && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#09090B]">
                    {generatedTool.toolName}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-1">{generatedTool.description}</p>
                </div>

                <div className="space-y-3">
                  {generatedTool.inputs.map((inp) => (
                    <div key={inp.name} className="space-y-1">
                      <label className="block text-xs font-medium text-[#09090B]">
                        {inp.label}
                      </label>
                      {inp.type === "select" && inp.options && inp.options.length > 0 ? (
                        <select
                          value={toolValues[inp.name] ?? inp.defaultValue}
                          onChange={(e) =>
                            setToolValues((prev) => ({ ...prev, [inp.name]: e.target.value }))
                          }
                          className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                        >
                          {inp.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={inp.type === "number" ? "number" : "text"}
                          step="any"
                          value={toolValues[inp.name] ?? ""}
                          onChange={(e) =>
                            setToolValues((prev) => ({ ...prev, [inp.name]: e.target.value }))
                          }
                          className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] font-mono tabular-nums focus:outline-none focus:border-[#09090B]"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleRunTool}
                  className="w-full py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-4 h-4" strokeWidth={1.5} />
                  <span>{t(lang, "تشغيل الأداة وحساب النتيجة", "Run Tool")}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-[#09090B]">
                    {t(lang, "النتيجة الفورية", "Live Output")}
                  </h4>

                  {toolEvalError ? (
                    <div className="p-3 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                      {toolEvalError}
                    </div>
                  ) : toolResult ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-xs text-[#52525B]">
                          {t(lang, "المخرج الأساسي", "Primary Result")}
                        </div>
                        <div className="mt-1 font-mono text-2xl font-bold text-[#09090B] tabular-nums">
                          {toolResult.primaryResult}{" "}
                          {toolResult.unit && (
                            <span className="text-sm font-normal text-[#52525B]">
                              {toolResult.unit}
                            </span>
                          )}
                        </div>
                      </div>

                      {toolResult.breakdown && toolResult.breakdown.length > 0 && (
                        <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-white">
                          {toolResult.breakdown.map((row, i) => (
                            <div
                              key={i}
                              className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                            >
                              <span className="text-[#52525B]">{row.label}</span>
                              <span className="font-mono font-medium text-[#09090B] tabular-nums">
                                {row.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}

                  <p className="text-xs text-[#52525B] leading-relaxed">
                    {generatedTool.formulaExplanation}
                  </p>
                </div>

                <details className="text-xs text-[#52525B] border-t border-[#E4E4E7] pt-3">
                  <summary className="cursor-pointer hover:text-[#09090B]">
                    {t(lang, "عرض دالة JavaScript المولدة", "View generated JavaScript")}
                  </summary>
                  <pre
                    dir="ltr"
                    className="mt-2 p-3 rounded-xl bg-white border border-[#E4E4E7] text-[11px] text-[#09090B] overflow-x-auto"
                  >
                    {generatedTool.jsBody}
                  </pre>
                </details>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mode 4: Smart Web Research & Price Comparison */}
      {mode === "research" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "مقارنة الأسعار والبحث التحليلي الذكي", "Smart Price Research")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "قارن الأسعار والرحلات أو الأدوات والمنتجات في جدول منظم مخصص وفق ذاكرتك المحفوظة.",
                  "Compare prices, flights, tools, or products in a structured table tailored to your memory."
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={researchQuery}
                onChange={(e) => setResearchQuery(e.target.value)}
                placeholder={t(
                  lang,
                  "مثال: مقارنة أسعار رحلات الطيران من الرياض إلى دبي هذا الأسبوع أو أفضل 4 أدوات إدارة مشاريع",
                  "e.g., Compare flight prices from Riyadh to Dubai this week or top 4 project management tools"
                )}
                className="flex-1 bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
              />
              <button
                type="button"
                onClick={handleRunResearch}
                disabled={researchLoading || !researchQuery.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {researchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Search className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>{t(lang, "بدء المقارنة", "Run Comparison")}</span>
              </button>
            </div>

            {researchError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {researchError}
              </div>
            )}
          </div>

          {researchResult && (
            <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <h3 className="font-display text-base font-bold text-[#09090B]">
                    {researchResult.title}
                  </h3>
                  <p className="text-xs text-[#52525B] leading-relaxed">
                    {researchResult.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddApproval({
                      type: "email",
                      title: t(
                        lang,
                        `إرسال بريد استفسار حول: ${researchResult.bestPickName}`,
                        `Send inquiry email about: ${researchResult.bestPickName}`
                      ),
                      description: t(
                        lang,
                        `استفسار عن تفاصيل العرض والتوفر بناءً على المقارنة: ${researchResult.bestPickReason}`,
                        `Request offer and availability details based on comparison: ${researchResult.bestPickReason}`
                      ),
                      recipientOrChannel: t(
                        lang,
                        `بريد الاستفسار · ${researchResult.bestPickName}`,
                        `Inquiry Email · ${researchResult.bestPickName}`
                      ),
                    });
                    onNavigate("security");
                  }}
                  className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
                  <span>{t(lang, "طلب موافقة إرسال بريد استفسار", "Request Email Approval")}</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#09090B]">
                <span className="font-semibold">
                  {t(
                    lang,
                    `التوصية الأفضل: ${researchResult.bestPickName}`,
                    `Best Pick: ${researchResult.bestPickName}`
                  )}
                </span>
                <span className="mx-2 text-zinc-400">·</span>
                <span className="text-[#52525B]">{researchResult.bestPickReason}</span>
              </div>

              <div className="overflow-x-auto border border-[#E4E4E7] rounded-xl">
                <table className={`w-full ${lang === "ar" ? "text-right" : "text-left"} text-xs`}>
                  <thead className="bg-[#F8FAFC] text-[#52525B] border-b border-[#E4E4E7]">
                    <tr>
                      <th className="py-3 px-4 font-medium">{t(lang, "الخيار", "Option")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "المزود", "Provider")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "السعر التقديري", "Est. Price")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "التقييم", "Rating")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "المزايا", "Pros")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "العيوب", "Cons")}</th>
                      <th className="py-3 px-4 font-medium">{t(lang, "الخلاصة", "Verdict")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7] bg-white">
                    {researchResult.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#09090B]">{row.optionName}</td>
                        <td className="py-3 px-4 text-[#52525B]">{row.provider}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#09090B] tabular-nums whitespace-nowrap">
                          {row.priceDisplay}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#09090B] tabular-nums whitespace-nowrap">
                          {row.rating}
                        </td>
                        <td className="py-3 px-4 text-[#52525B]">{row.pros}</td>
                        <td className="py-3 px-4 text-[#52525B]">{row.cons}</td>
                        <td className="py-3 px-4 font-medium text-[#09090B]">{row.verdict}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
