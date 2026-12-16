import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Play,
  Plus,
  Rocket,
  Trash2,
  Workflow,
  Zap,
} from "lucide-react";
import type {
  AppLang,
  BrandVoiceProfile,
  MemoryItem,
  PendingApprovalItem,
  WorkflowActionStep,
  WorkflowDefinition,
} from "../../types";
import { postGemini } from "../../utils/api";
import { localizeWorkflow, t } from "../../utils/i18n";

interface ProTemplate {
  id: string;
  titleAr: string;
  titleEn: string;
  categoryAr: string;
  categoryEn: string;
  descAr: string;
  descEn: string;
  prompt: string;
}

const PRO_TEMPLATES: ProTemplate[] = [
  {
    id: "tpl-jordan-gcc",
    titleAr: "خطة إطلاق متجر في الأردن والخليج",
    titleEn: "Jordan & GCC Store Launch Plan",
    categoryAr: "تجارة إلكترونية",
    categoryEn: "E-Commerce",
    descAr: "خارطة طريق شاملة تشمل الدفع عند الاستلام، شركات الشحن المحلية، والتسعير بالدينار والريال.",
    descEn: "End-to-end launch roadmap covering COD logistics, local couriers, and JOD/SAR pricing.",
    prompt:
      "أنشئ خطة إطلاق عملية لمتجر إلكتروني يستهدف الأردن ودول الخليج لمدة 30 يوماً، شاملة التوريد، بوابات الدفع، الشحن المحلي، واستراتيجية المحتوى الأولى.",
  },
  {
    id: "tpl-viral-60",
    titleAr: "سكريبت فيديو فيرال 60 ثانية",
    titleEn: "60-Second Viral Video Script",
    categoryAr: "صناعة محتوى",
    categoryEn: "Content Creation",
    descAr: "نص ريلز أو تيك توك مضبوط بالثواني مع هوك قوي في أول 3 ثوانٍ ومشاهد مقترحة.",
    descEn: "Second-by-second Reels/TikTok script with a high-retention 3-second hook and visual cues.",
    prompt:
      "اكتب سكريبت فيديو قصير مدته 60 ثانية بأسلوب سريع وجذاب يحقق انتشاراً عالياً (Viral) لعرض منتج أو خدمة رقمية، مع تقسيم الهوك والمحتوى والدعوة للإجراء.",
  },
  {
    id: "tpl-paid-ads",
    titleAr: "حملة إعلانية ممولة كاملة",
    titleEn: "Full Paid Ad Campaign Blueprint",
    categoryAr: "تسويق وأداء",
    categoryEn: "Performance Ads",
    descAr: "هيكلة حملة Meta & TikTok مع 3 زوايا إعلانية، نصوص أساسية، واستهداف الجمهور.",
    descEn: "Complete Meta & TikTok campaign structure with 3 ad angles, primary copy, and audience targeting.",
    prompt:
      "صمم حملة إعلانية ممولة متكاملة تتضمن تقسيم الميزانية، 3 نصوص إعلانية بزوايا نفسية مختلفة، ومؤشرات الأداء المستهدفة.",
  },
  {
    id: "tpl-supplier-neg",
    titleAr: "تفاوض لتخفيض عقد مورد",
    titleEn: "Supplier Contract Negotiation Brief",
    categoryAr: "عمليات ومشتريات",
    categoryEn: "Operations",
    descAr: "رسالة تفاوض احترافية ونقاط ضغط للحصول على خصم كميات وشروط سداد مرنة.",
    descEn: "Professional negotiation script and leverage points to secure volume discounts and better terms.",
    prompt:
      "جهّز خطة تفاوض ورسالة رسمية مقنعة لمخاطبة مورد حالي بهدف تخفيض التكلفة بنسبة 15% وتحسين شروط التوريد دون التأثير على الجودة.",
  },
  {
    id: "tpl-newsletter",
    titleAr: "نشرة بريدية أسبوعية عالية التحويل",
    titleEn: "High-Converting Weekly Newsletter",
    categoryAr: "بريد إلكتروني",
    categoryEn: "Email Marketing",
    descAr: "قالب نشرة بريدية جاهز بعنوان جذاب، قصة افتتاحية، وقسم عرض ذكي.",
    descEn: "Ready-to-send newsletter structure with high-open subject lines, story hook, and CTA.",
    prompt:
      "اكتب نشرة بريدية احترافية تتضمن 3 عناوين مقترحة لرفع نسبة الفتح، مقدمة قصصية، قيمة تعليمية سريعة، وخاتمة تحول القارئ إلى عميل.",
  },
  {
    id: "tpl-pricing-pack",
    titleAr: "استراتيجية تسعير وتغليف منتج جديد",
    titleEn: "Product Pricing & Packaging Strategy",
    categoryAr: "نمو المنتجات",
    categoryEn: "Product Growth",
    descAr: "تصميم 3 باقات تسعير ذكية لرفع متوسط قيمة الطلب (AOV) وتجربة فتح صندوق مميزة.",
    descEn: "Design 3-tier pricing bundles to lift AOV plus a memorable unboxing experience.",
    prompt:
      "اقترح استراتيجية تسعير من 3 باقات (أساسية، متقدمة، VIP) لمنتج جديد مع أفكار تغليف ترفع القيمة المدركة وتشجع العملاء على مشاركة التجربة.",
  },
];

interface WorkflowStepExecution {
  stepId: string;
  status: "idle" | "running" | "done" | "error";
  outputSummary?: string;
  deliverableText?: string;
  error?: string;
}

interface AutomationsVaultWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  workflows: WorkflowDefinition[];
  onSaveWorkflows: (items: WorkflowDefinition[]) => void;
  brandVoice: BrandVoiceProfile | null;
  useBrandVoice: boolean;
  onAddApproval: (item: Omit<PendingApprovalItem, "id" | "status" | "createdAt">) => void;
  onAwardXp: (amount: number, reason: string) => void;
}

export function AutomationsVaultWorkspace({
  lang,
  memories,
  workflows,
  onSaveWorkflows,
  brandVoice,
  useBrandVoice,
  onAddApproval,
  onAwardXp,
}: AutomationsVaultWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"workflows" | "templates">("workflows");

  // Workflow Builder State
  const [selectedWfId, setSelectedWfId] = useState<string>(workflows[0]?.id || "");
  const rawActiveWf = workflows.find((w) => w.id === selectedWfId) || workflows[0];
  const activeWf = rawActiveWf ? localizeWorkflow(rawActiveWf, lang) : undefined;

  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepType, setNewStepType] = useState<WorkflowActionStep["stepType"]>("analyze");
  const [runningWf, setRunningWf] = useState(false);
  const [stepStates, setStepStates] = useState<Record<string, WorkflowStepExecution>>({});

  // Pro Templates State
  const [customTemplateContext, setCustomTemplateContext] = useState("");
  const [runningTemplateId, setRunningTemplateId] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [templateOutput, setTemplateOutput] = useState<{
    title: string;
    executiveOverview: string;
    sections: Array<{ heading: string; content: string }>;
    nextActionChecklist: string[];
  } | null>(null);
  const [copiedTpl, setCopiedTpl] = useState(false);

  const ArrowIcon = lang === "ar" ? ArrowLeft : ArrowRight;

  function updateActiveWorkflow(patch: Partial<WorkflowDefinition>) {
    if (!activeWf) return;
    onSaveWorkflows(workflows.map((w) => (w.id === activeWf.id ? { ...w, ...patch } : w)));
  }

  function handleCreateWorkflow() {
    const fresh: WorkflowDefinition = {
      id: `wf-${Date.now()}`,
      name: t(lang, "مسار أتمتة جديد", "New Automation Workflow"),
      triggerTitle: t(lang, "مراقبة سعر منتج", "Monitor Product Price"),
      triggerContext: t(lang, "منتج إلكتروني في السوق المحلي", "Trending product in local market"),
      steps: [
        {
          id: `wfs-${Date.now()}-1`,
          title: t(lang, "تحليل المنافسين", "Analyze Competitors"),
          stepType: "analyze",
        },
        {
          id: `wfs-${Date.now()}-2`,
          title: t(lang, "إرسال تنبيه للموافقات", "Send Approval Alert"),
          stepType: "approval_alert",
        },
      ],
    };
    onSaveWorkflows([fresh, ...workflows]);
    setSelectedWfId(fresh.id);
    setStepStates({});
  }

  function handleAddStep() {
    if (!activeWf || !newStepTitle.trim()) return;
    const step: WorkflowActionStep = {
      id: `wfs-${Date.now()}`,
      title: newStepTitle.trim(),
      stepType: newStepType,
    };
    updateActiveWorkflow({ steps: [...activeWf.steps, step] });
    setNewStepTitle("");
  }

  function handleRemoveStep(stepId: string) {
    if (!activeWf) return;
    updateActiveWorkflow({ steps: activeWf.steps.filter((s) => s.id !== stepId) });
  }

  async function handleRunWorkflow() {
    if (!activeWf || activeWf.steps.length === 0 || runningWf) return;
    setRunningWf(true);

    const initialMap: Record<string, WorkflowStepExecution> = {};
    for (const s of activeWf.steps) {
      initialMap[s.id] = { stepId: s.id, status: "idle" };
    }
    setStepStates(initialMap);

    const accumulatedOutputs: string[] = [];

    for (const step of activeWf.steps) {
      setStepStates((prev) => ({
        ...prev,
        [step.id]: { stepId: step.id, status: "running" },
      }));

      try {
        const res = await postGemini<{
          outputSummary: string;
          deliverableText: string;
          createsApproval: boolean;
          approvalAction?: {
            type: "email" | "social_post" | "call";
            title: string;
            description: string;
            recipientOrChannel: string;
          } | null;
        }>("/api/gemini/run-workflow-step", {
          triggerTitle: activeWf.triggerTitle,
          triggerContext: activeWf.triggerContext,
          stepTitle: step.title,
          stepType: step.stepType,
          previousOutputs: accumulatedOutputs,
          memories,
          brandVoiceDirective:
            useBrandVoice && brandVoice ? brandVoice.systemDirective : undefined,
        });

        accumulatedOutputs.push(`[${step.title}]: ${res.deliverableText}`);

        if (res.createsApproval && res.approvalAction) {
          onAddApproval(res.approvalAction);
        } else if (step.stepType === "approval_alert") {
          onAddApproval({
            type: "email",
            title: `${activeWf.name} — ${step.title}`,
            description: res.outputSummary,
            recipientOrChannel: activeWf.triggerTitle,
          });
        }

        setStepStates((prev) => ({
          ...prev,
          [step.id]: {
            stepId: step.id,
            status: "done",
            outputSummary: res.outputSummary,
            deliverableText: res.deliverableText,
          },
        }));
      } catch (err) {
        setStepStates((prev) => ({
          ...prev,
          [step.id]: {
            stepId: step.id,
            status: "error",
            error: (err as Error).message,
          },
        }));
        break;
      }
    }

    setRunningWf(false);
    onAwardXp(40, t(lang, "تشغيل مسار أتمتة ذكي", "Executed automation workflow"));
  }

  async function handleRunTemplate(tpl: ProTemplate) {
    if (runningTemplateId) return;
    setTemplateError(null);
    setRunningTemplateId(tpl.id);

    try {
      const res = await postGemini<{
        title: string;
        executiveOverview: string;
        sections: Array<{ heading: string; content: string }>;
        nextActionChecklist: string[];
      }>("/api/gemini/run-template", {
        templateTitle: lang === "en" ? tpl.titleEn : tpl.titleAr,
        templatePrompt: tpl.prompt,
        customInputs: customTemplateContext.trim() || undefined,
        memories,
        brandVoiceDirective:
          useBrandVoice && brandVoice ? brandVoice.systemDirective : undefined,
      });
      setTemplateOutput(res);
      onAwardXp(30, t(lang, "تشغيل قالب جاهز", "Executed Pro Template"));
    } catch (err) {
      setTemplateError((err as Error).message);
    } finally {
      setRunningTemplateId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("workflows")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === "workflows"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Workflow className="w-4 h-4" />
          <span>{t(lang, "منشئ مسارات الأتمتة (If -> Then)", "Visual Workflow Builder")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("templates")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === "templates"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Rocket className="w-4 h-4" />
          <span>{t(lang, "مكتبة القوالب الجاهزة بنقرة واحدة", "One-Click Pro Templates Vault")}</span>
        </button>
      </div>

      {/* 1. Visual Workflow & Automation Builder */}
      {activeTab === "workflows" && activeWf && (
        <section className="space-y-6">
          {/* Workflow Selector & Controls */}
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {workflows.map((rawWf) => {
                const wf = localizeWorkflow(rawWf, lang);
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => {
                      setSelectedWfId(wf.id);
                      setStepStates({});
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                      wf.id === activeWf.id
                        ? "border-[#09090B] bg-[#09090B] text-white"
                        : "border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                    }`}
                  >
                    {wf.name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleCreateWorkflow}
                className="px-3.5 py-2 rounded-xl border border-dashed border-zinc-400 hover:border-[#09090B] bg-white text-xs text-[#09090B] flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, "مسار جديد", "New Workflow")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={runningWf || activeWf.steps.length === 0}
              className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {runningWf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>{t(lang, "تشغيل المسار الآن", "Run Workflow Now")}</span>
            </button>
          </div>

          {/* Visual Node Pipeline (If This -> Then That) */}
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#52525B] mb-1.5">
                  {t(lang, "اسم المسار", "Workflow Name")}
                </label>
                <input
                  type="text"
                  value={activeWf.name}
                  onChange={(e) => updateActiveWorkflow({ name: e.target.value })}
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52525B] mb-1.5">
                  {t(lang, "سياق المشغّل (المنتج / السوق / الموضوع)", "Trigger Context")}
                </label>
                <input
                  type="text"
                  value={activeWf.triggerContext}
                  onChange={(e) => updateActiveWorkflow({ triggerContext: e.target.value })}
                  className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
                />
              </div>
            </div>

            {/* Visual Flow Nodes */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 overflow-x-auto pb-2">
              {/* Trigger Node */}
              <div className="min-w-[230px] rounded-xl border border-[#09090B] bg-[#F4F4F5] p-4 space-y-2 shrink-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
                  <Zap className="w-4 h-4" />
                  <span>{t(lang, "إذا حدث (Trigger)", "IF THIS (Trigger)")}</span>
                </div>
                <select
                  value={activeWf.triggerTitle}
                  onChange={(e) => updateActiveWorkflow({ triggerTitle: e.target.value })}
                  className="w-full bg-white border border-[#E4E4E7] rounded-lg px-2.5 py-1.5 text-xs text-[#09090B]"
                >
                  <option value="مراقبة سعر منتج">
                    {t(lang, "مراقبة سعر منتج", "Monitor Product Price")}
                  </option>
                  <option value="وصول عميل محتمل جديد">
                    {t(lang, "وصول عميل محتمل جديد", "New Lead Arrived")}
                  </option>
                  <option value="انخفاض التفاعل الأسبوعي">
                    {t(lang, "انخفاض التفاعل الأسبوعي", "Weekly Engagement Drop")}
                  </option>
                  <option value="تقرير مبيعات يومي">
                    {t(lang, "تقرير مبيعات يومي", "Daily Sales Report")}
                  </option>
                </select>
                <p className="text-[11px] text-[#52525B] truncate">{activeWf.triggerContext}</p>
              </div>

              {activeWf.steps.map((step, index) => {
                const st = stepStates[step.id];
                const isRunning = st?.status === "running";
                const isDone = st?.status === "done";
                return (
                  <div key={step.id} className="flex flex-col lg:flex-row items-center gap-3 shrink-0">
                    <ArrowIcon className="w-5 h-5 text-zinc-400 rotate-90 lg:rotate-0 shrink-0" />
                    <div
                      className={`min-w-[230px] max-w-[260px] rounded-xl border p-4 space-y-2 transition-all ${
                        isRunning
                          ? "border-[#09090B] bg-zinc-100 animate-pulse"
                          : isDone
                            ? "border-[#09090B] bg-[#F8FAFC]"
                            : "border-[#E4E4E7] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#09090B]">
                          {t(lang, `إجراء ${index + 1}`, `Action ${index + 1}`)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#09090B]" />}
                          {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#09090B]" />}
                          <button
                            type="button"
                            onClick={() => handleRemoveStep(step.id)}
                            aria-label={t(lang, "حذف الإجراء", "Delete step")}
                            className="text-zinc-400 hover:text-[#09090B]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-sm font-semibold text-[#09090B]">{step.title}</div>
                      <div className="text-[11px] text-[#52525B]">
                        {step.stepType === "analyze"
                          ? t(lang, "تحليل ذكي", "AI Analysis")
                          : step.stepType === "draft"
                            ? t(lang, "صياغة محتوى", "Content Draft")
                            : step.stepType === "strategy"
                              ? t(lang, "تخطيط خطوات", "Action Strategy")
                              : t(lang, "إرسال لبوابة الموافقات", "Queue Approval Alert")}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Action Step Bar */}
            <div className="pt-4 border-t border-[#E4E4E7] flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newStepTitle}
                onChange={(e) => setNewStepTitle(e.target.value)}
                placeholder={t(
                  lang,
                  "أضف خطوة جديدة (مثال: كتابة تغريدة إعلان الخصم)...",
                  "Add next step (e.g., Draft counter-offer tweet)..."
                )}
                className="flex-1 bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-4 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
              />
              <select
                value={newStepType}
                onChange={(e) => setNewStepType(e.target.value as WorkflowActionStep["stepType"])}
                className="bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B]"
              >
                <option value="analyze">{t(lang, "تحليل وبحث", "Analyze")}</option>
                <option value="draft">{t(lang, "صياغة محتوى", "Draft Content")}</option>
                <option value="strategy">{t(lang, "خطة تنفيذية", "Strategy")}</option>
                <option value="approval_alert">{t(lang, "إرسال تنبيه للموافقات", "Approval Alert")}</option>
              </select>
              <button
                type="button"
                onClick={handleAddStep}
                disabled={!newStepTitle.trim()}
                className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, "إضافة خطوة", "Add Step")}</span>
              </button>
            </div>
          </div>

          {/* Live Step Outputs */}
          {Object.values(stepStates).some((s) => s.status !== "idle") && (
            <div className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#09090B]">
                {t(lang, "نتائج تنفيذ المسار المباشر", "Live Workflow Execution Output")}
              </h3>
              <div className="space-y-3">
                {activeWf.steps.map((step, idx) => {
                  const st = stepStates[step.id];
                  if (!st || st.status === "idle") return null;
                  return (
                    <div
                      key={step.id}
                      className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#09090B]">
                          {idx + 1}. {step.title}
                        </span>
                        <span className="font-medium text-[#09090B]">
                          {st.status === "done"
                            ? t(lang, "مكتمل ✓", "Completed ✓")
                            : st.status === "running"
                              ? t(lang, "جاري التنفيذ...", "Running...")
                              : t(lang, "فشل", "Failed")}
                        </span>
                      </div>
                      {st.outputSummary && (
                        <p className="text-xs font-semibold text-[#09090B]">{st.outputSummary}</p>
                      )}
                      {st.deliverableText && (
                        <p className="text-xs text-[#52525B] whitespace-pre-wrap leading-relaxed">
                          {st.deliverableText}
                        </p>
                      )}
                      {st.error && <p className="text-xs font-medium text-[#09090B]">{st.error}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. One-Click Pro Templates Vault */}
      {activeTab === "templates" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-6 space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "مكتبة القوالب الاحترافية بنقرة واحدة", "One-Click Pro Templates Vault")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "اختر أي قالب ليتم تنفيذه فوراً عبر Buse AI وفق ذاكرتك وهويتك الصوتية المستنسخة.",
                  "Click any ready-made template to auto-fill and execute immediately with your Memory & Brand Voice."
                )}
              </p>
            </div>

            <input
              type="text"
              value={customTemplateContext}
              onChange={(e) => setCustomTemplateContext(e.target.value)}
              placeholder={t(
                lang,
                "تخصيص اختياري قبل التشغيل (مثال: متجر عبايات فاخرة في الرياض أو قناة تقنية)...",
                "Optional context before launching (e.g., Luxury skincare brand in Amman)..."
              )}
              className="w-full bg-white border border-[#E4E4E7] rounded-xl px-4 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
            />

            {templateError && (
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#09090B] text-xs font-medium text-[#09090B]">
                {templateError}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {PRO_TEMPLATES.map((tpl) => {
              const isBusy = runningTemplateId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-[#E4E4E7] bg-white p-6 flex flex-col justify-between gap-4 hover:border-[#09090B] transition-colors"
                >
                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-[#52525B]">
                      {lang === "en" ? tpl.categoryEn : tpl.categoryAr}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[#09090B]">
                      {lang === "en" ? tpl.titleEn : tpl.titleAr}
                    </h3>
                    <p className="text-xs text-[#52525B] leading-relaxed">
                      {lang === "en" ? tpl.descEn : tpl.descAr}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRunTemplate(tpl)}
                    disabled={Boolean(runningTemplateId)}
                    className="w-full py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Rocket className="w-4 h-4" />
                    )}
                    <span>
                      {isBusy
                        ? t(lang, "جاري التنفيذ...", "Generating...")
                        : t(lang, "تشغيل القالب بنقرة واحدة", "Launch Template")}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {templateOutput && (
            <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#09090B]">
                    {templateOutput.title}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-1">{templateOutput.executiveOverview}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = [
                      templateOutput.title,
                      templateOutput.executiveOverview,
                      ...templateOutput.sections.map((s) => `\n## ${s.heading}\n${s.content}`),
                    ].join("\n");
                    navigator.clipboard?.writeText(text);
                    setCopiedTpl(true);
                    setTimeout(() => setCopiedTpl(false), 1500);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 text-xs text-[#09090B] font-medium flex items-center gap-1.5"
                >
                  {copiedTpl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTpl ? t(lang, "تم النسخ", "Copied") : t(lang, "نسخ النتيجة", "Copy Output")}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {templateOutput.sections.map((sec, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] space-y-2"
                  >
                    <h4 className="text-xs font-semibold text-[#09090B]">{sec.heading}</h4>
                    <p className="text-xs text-[#52525B] whitespace-pre-wrap leading-relaxed">
                      {sec.content}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] space-y-2">
                <h4 className="text-xs font-semibold text-[#09090B]">
                  {t(lang, "خطوات التنفيذ الفورية", "Immediate Action Checklist")}
                </h4>
                <ul className="space-y-1 text-xs text-[#52525B] list-disc list-inside">
                  {templateOutput.nextActionChecklist.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
