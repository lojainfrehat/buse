import { useState } from "react";
import {
  Brain,
  Check,
  Edit3,
  Mail,
  PhoneCall,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  AppLang,
  MemoryItem,
  PendingApprovalItem,
  SensitiveActionType,
} from "../../types";
import { localizeApprovalItem, localizeMemoryItem, t } from "../../utils/i18n";

interface SecurityMemoryWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  onSaveMemories: (items: MemoryItem[]) => void;
  approvals: PendingApprovalItem[];
  onResolveApproval: (id: string, decision: "approved" | "rejected") => void;
  onAddApproval: (item: Omit<PendingApprovalItem, "id" | "status" | "createdAt">) => void;
}

const MEMORY_CATEGORIES = [
  { value: "عام", ar: "عام", en: "General" },
  { value: "عمل", ar: "عمل", en: "Work" },
  { value: "سفر", ar: "سفر", en: "Travel" },
  { value: "تسويق", ar: "تسويق", en: "Marketing" },
  { value: "أسلوب", ar: "أسلوب", en: "Style" },
];

export function SecurityMemoryWorkspace({
  lang,
  memories,
  onSaveMemories,
  approvals,
  onResolveApproval,
  onAddApproval,
}: SecurityMemoryWorkspaceProps) {
  const [newKey, setNewKey] = useState("");
  const [newCategory, setNewCategory] = useState("عام");
  const [newValue, setNewValue] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editValue, setEditValue] = useState("");

  function handleAddMemory() {
    if (!newKey.trim() || !newValue.trim()) return;
    const item: MemoryItem = {
      id: `mem-${Date.now()}`,
      key: newKey.trim(),
      category: newCategory.trim() || (lang === "en" ? "General" : "عام"),
      value: newValue.trim(),
      updatedAt: t(lang, "الآن", "Just now"),
    };
    onSaveMemories([item, ...memories]);
    setNewKey("");
    setNewValue("");
  }

  function startEditMemory(item: MemoryItem) {
    setEditingId(item.id);
    setEditKey(item.key);
    setEditCategory(item.category);
    setEditValue(item.value);
  }

  function saveEditMemory(id: string) {
    if (!editKey.trim() || !editValue.trim()) return;
    onSaveMemories(
      memories.map((m) =>
        m.id === id
          ? {
              ...m,
              key: editKey.trim(),
              category: editCategory.trim() || (lang === "en" ? "General" : "عام"),
              value: editValue.trim(),
              updatedAt: t(lang, "محدث الآن", "Updated now"),
            }
          : m
      )
    );
    setEditingId(null);
  }

  function deleteMemory(id: string) {
    onSaveMemories(memories.filter((m) => m.id !== id));
  }

  function triggerSensitiveAction(type: SensitiveActionType) {
    if (type === "email") {
      onAddApproval({
        type: "email",
        title: t(
          lang,
          "إرسال بريد تأكيد شراكة رسمي",
          "Send Official Partnership Confirmation Email"
        ),
        description: t(
          lang,
          "سيتم إرسال مسودة الاتفاقية النهائية وجدول التسليم إلى البريد المعتمد.",
          "The final agreement draft and delivery schedule will be sent to the verified recipient."
        ),
        recipientOrChannel: "partners@gulfcommerce.sa",
      });
    } else if (type === "social_post") {
      onAddApproval({
        type: "social_post",
        title: t(
          lang,
          "نشر منشور ترويجي على Instagram و Facebook",
          "Publish Promotional Post on Instagram & Facebook"
        ),
        description: t(
          lang,
          "منشور مجدول يتضمن ملخص إطلاق الخدمة الجديدة مع الوسوم المقترحة.",
          "Scheduled post featuring the new service launch summary and suggested hashtags."
        ),
        recipientOrChannel: "Instagram · Facebook",
      });
    } else {
      onAddApproval({
        type: "call",
        title: t(
          lang,
          "إجراء مكالمة تفاوض هاتفية مع مورد التغليف",
          "Place Supplier Negotiation Phone Call"
        ),
        description: t(
          lang,
          "اتصال صوتي مجدول لتنسيق مواعيد التوريد ومراجعة شروط الشحن.",
          "Scheduled voice call to coordinate delivery dates and review shipping terms."
        ),
        recipientOrChannel: "+966 50 000 4820",
      });
    }
  }

  function getActionIcon(type: SensitiveActionType) {
    switch (type) {
      case "email":
        return <Mail className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
      case "social_post":
        return <Share2 className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
      case "call":
        return <PhoneCall className="w-4 h-4 text-[#09090B]" strokeWidth={1.5} />;
    }
  }

  function getActionTypeLabel(type: SensitiveActionType) {
    switch (type) {
      case "email":
        return t(lang, "إرسال بريد إلكتروني", "Send Email");
      case "social_post":
        return t(lang, "نشر على التواصل الاجتماعي", "Social Media Post");
      case "call":
        return t(lang, "مكالمة هاتفية", "Phone Call");
    }
  }

  function getCategoryDisplay(cat: string) {
    const found = MEMORY_CATEGORIES.find((c) => c.value === cat || c.en === cat);
    if (!found) return cat;
    return lang === "en" ? found.en : found.ar;
  }

  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const resolvedApprovals = approvals.filter((a) => a.status !== "pending").slice(0, 8);

  return (
    <div className="space-y-8">
      {/* Section 1: Explicit Approval Gate (Strictly Non-Financial) */}
      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#09090B] shrink-0 mt-0.5" strokeWidth={1.5} />
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(
                  lang,
                  "بوابة الموافقة الصريحة للإجراءات الحساسة",
                  "Explicit Approval Gate for Sensitive Actions"
                )}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "لا ينفذ Buse AI أي إرسال بريد إلكتروني أو نشر على وسائل التواصل الاجتماعي أو مكالمة هاتفية قبل موافقتك الصريحة.",
                  "Buse AI never sends emails, publishes social posts, or places phone calls without your explicit approval."
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerSensitiveAction("email")}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 hover:border-[#09090B] text-xs font-medium text-[#09090B] transition-colors"
            >
              {t(lang, "+ طلب إرسال بريد", "+ Test Email Request")}
            </button>
            <button
              type="button"
              onClick={() => triggerSensitiveAction("social_post")}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 hover:border-[#09090B] text-xs font-medium text-[#09090B] transition-colors"
            >
              {t(lang, "+ طلب نشر محتوى", "+ Test Social Post")}
            </button>
            <button
              type="button"
              onClick={() => triggerSensitiveAction("call")}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 hover:border-[#09090B] text-xs font-medium text-[#09090B] transition-colors"
            >
              {t(lang, "+ طلب مكالمة هاتفية", "+ Test Phone Call")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* Pending Approvals Column */}
          <div className="space-y-4">
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              {t(
                lang,
                `طلبات بانتظار الموافقة (${pendingApprovals.length})`,
                `Pending Approval Requests (${pendingApprovals.length})`
              )}
            </h3>

            {pendingApprovals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-8 text-center text-xs text-[#52525B]">
                {t(
                  lang,
                  "لا توجد طلبات حساسة معلقة حالياً. يمكنك إنشاء طلب تجريبي من الأزرار أعلاه أو عبر محادثة الوكيل.",
                  "No pending sensitive requests right now. Trigger a sample request above or via Agent Chat."
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.map((rawItem) => {
                  const item = localizeApprovalItem(rawItem, lang);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#E4E4E7] bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-[#09090B] font-medium">
                          {getActionIcon(item.type)}
                          <span>{getActionTypeLabel(item.type)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#52525B]">{item.recipientOrChannel}</span>
                        </div>
                        <span className="text-[#09090B] font-semibold">
                          {t(lang, "بانتظار الموافقة", "Pending Approval")}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-[#09090B]">{item.title}</h4>
                        <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E4E7]">
                        <span className="text-xs text-[#52525B]">
                          {t(lang, `توقيت الطلب: ${item.createdAt}`, `Requested at: ${item.createdAt}`)}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onResolveApproval(item.id, "rejected")}
                            className="px-3.5 py-1.5 rounded-lg border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 hover:border-[#09090B] text-xs font-medium text-[#09090B] flex items-center gap-1.5 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>{t(lang, "رفض", "Reject")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onResolveApproval(item.id, "approved")}
                            className="px-4 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>{t(lang, "موافق", "Approve")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Decisions Audit History Column */}
          <div className="space-y-4">
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              {t(
                lang,
                `سجل القرارات الأخيرة (${resolvedApprovals.length})`,
                `Recent Decisions Log (${resolvedApprovals.length})`
              )}
            </h3>

            {resolvedApprovals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-8 text-center text-xs text-[#52525B]">
                {t(
                  lang,
                  "سيظهر هنا سجل الإجراءات التي تمت الموافقة عليها أو رفضها للمراجعة السريعة.",
                  "Approved or rejected actions will appear here for quick audit review."
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-2xl bg-white overflow-hidden">
                {resolvedApprovals.map((rawItem) => {
                  const item = localizeApprovalItem(rawItem, lang);
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-[#09090B] font-medium">
                          {getActionIcon(item.type)}
                          <span className="truncate">{item.title}</span>
                        </div>
                        <div className="text-[11px] text-[#52525B]">
                          {item.recipientOrChannel} · {item.resolvedAt || item.createdAt}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-semibold ${
                          item.status === "approved" ? "text-[#09090B]" : "text-[#52525B]"
                        }`}
                      >
                        {item.status === "approved"
                          ? t(lang, "تمت الموافقة", "Approved")
                          : t(lang, "مرفوض", "Rejected")}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Editable Persistent Memory */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-6">
        <div className="flex items-start gap-3">
          <Brain className="w-6 h-6 text-[#09090B] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <h2 className="font-display text-base font-bold text-[#09090B]">
              {t(
                lang,
                "الذاكرة الدائمة القابلة للتعديل (Persistent Memory)",
                "Editable Persistent Memory"
              )}
            </h2>
            <p className="text-xs text-[#52525B] mt-1">
              {t(
                lang,
                "يتم حفظ هذه التفضيلات محلياً في متصفحك وحقنها تلقائياً في جميع أوامر ومحادثات Buse AI عبر كل مساحات العمل.",
                "These preferences are saved locally in your browser and automatically injected into all Buse AI prompts across every workspace."
              )}
            </p>
          </div>
        </div>

        {/* Add Memory Form */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
          <input
            type="text"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder={t(
              lang,
              "عنوان التفضيل (مثال: شركة الطيران المفضلة)",
              "Preference title (e.g., Preferred Airline)"
            )}
            className="bg-white border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="bg-white border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
          >
            {MEMORY_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {lang === "en" ? cat.en : cat.ar}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder={t(lang, "التفاصيل المحفوظة...", "Saved preference details...")}
            className="bg-white border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
          />
          <button
            type="button"
            onClick={handleAddMemory}
            disabled={!newKey.trim() || !newValue.trim()}
            className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            <span>{t(lang, "إضافة للذاكرة", "Add to Memory")}</span>
          </button>
        </div>

        {/* Memory List */}
        {memories.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#52525B] border border-dashed border-[#E4E4E7] rounded-xl bg-[#F8FAFC]">
            {t(
              lang,
              "الذاكرة فارغة حالياً. أضف تفضيلك الأول أعلاه ليبدأ الوكيل في استخدامه.",
              "Memory is empty right now. Add your first preference above so Buse AI can use it."
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-xl bg-white">
            {memories.map((rawMem) => {
              const mem = localizeMemoryItem(rawMem, lang);
              return (
                <div key={mem.id} className="p-4">
                  {editingId === mem.id ? (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={editKey}
                        onChange={(e) => setEditKey(e.target.value)}
                        className="bg-[#F8FAFC] border border-[#E4E4E7] rounded-lg px-3 py-1.5 text-xs text-[#09090B]"
                      />
                      <input
                        type="text"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="bg-[#F8FAFC] border border-[#E4E4E7] rounded-lg px-3 py-1.5 text-xs text-[#09090B]"
                      />
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="bg-[#F8FAFC] border border-[#E4E4E7] rounded-lg px-3 py-1.5 text-xs text-[#09090B]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditMemory(mem.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium"
                        >
                          {t(lang, "حفظ", "Save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg bg-[#F4F4F5] border border-[#E4E4E7] text-[#52525B] text-xs"
                        >
                          {t(lang, "إلغاء", "Cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#09090B]">{mem.key}</span>
                          <span className="text-[#52525B]">·</span>
                          <span className="text-[#09090B] font-medium">
                            {getCategoryDisplay(mem.category)}
                          </span>
                          <span className="text-[#52525B]">·</span>
                          <span className="text-[#52525B]">{mem.updatedAt}</span>
                        </div>
                        <p className="text-xs text-[#52525B]">{mem.value}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditMemory(mem)}
                          aria-label={t(lang, "تعديل التفضيل", "Edit memory")}
                          className="p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMemory(mem.id)}
                          aria-label={t(lang, "حذف التفضيل", "Delete memory")}
                          className="p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
