import { useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck, Trash2, X } from "lucide-react";
import type { AppLang } from "../types";
import { t } from "../utils/i18n";

interface PrivacySafetyModalProps {
  lang: AppLang;
  open: boolean;
  requireConsent: boolean;
  hasConsented: boolean;
  onAcceptConsent: () => void;
  onClose: () => void;
  onWipeAllData: () => void;
}

export function PrivacySafetyModal({
  lang,
  open,
  requireConsent,
  hasConsented,
  onAcceptConsent,
  onClose,
  onWipeAllData,
}: PrivacySafetyModalProps) {
  const [wipeDone, setWipeDone] = useState(false);

  if (!open) return null;

  function handleWipe() {
    onWipeAllData();
    setWipeDone(true);
    setTimeout(() => setWipeDone(false), 3000);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4E4E7] flex items-center justify-between gap-4 bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#09090B] shrink-0" />
            <h2 id="privacy-modal-title" className="font-display text-base font-bold text-[#09090B]">
              {t(
                lang,
                "سياسة الخصوصية والأمان وشروط الاستخدام",
                "Privacy Policy, Safety & Terms of Use"
              )}
            </h2>
          </div>

          {!requireConsent && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, "إغلاق", "Close")}
              className="p-1.5 rounded-xl text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/70 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs leading-relaxed text-[#52525B]">
          {requireConsent && !hasConsented && (
            <div className="p-4 rounded-xl border border-[#09090B] bg-[#F4F4F5] text-[#09090B] font-medium">
              {t(
                lang,
                "للمتابعة إلى خزانتي الذكية أو رفع الصور، يرجى مراجعة سياسة الخصوصية وشروط الآداب العامة والموافقة عليها أولاً.",
                "Before opening the Virtual Closet or uploading photos, please review and accept our Privacy Policy and Community Decency Terms."
              )}
            </div>
          )}

          {/* Privacy Guarantee */}
          <div className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] space-y-2">
            <div className="flex items-center gap-2 text-[#09090B] font-semibold text-sm">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  lang,
                  "1. خصوصية صورك وبياناتك الشخصية (Private Session Processing)",
                  "1. Photo & Wardrobe Privacy Guarantee"
                )}
              </span>
            </div>
            <p className="text-[#09090B]">
              {t(
                lang,
                "تُعالج صورك الشخصية وصور قطع خزانتك بشكل خاص داخل جلسة متصفحك فقط لتنفيذ التحليل والتنسيق المطلوب. لا يتم بيع صورك أو نشرها أو مشاركتها علناً أو استخدامها لأي أغراض إعلانية أبداً.",
                "Your personal photos and wardrobe images are processed privately inside your browser session solely to run the requested styling and analysis features. Your photos are never sold, published, indexed, or shared publicly."
              )}
            </p>
            <p className="text-[#52525B]">
              {t(
                lang,
                "تُحفظ تفضيلاتك محلياً في جهازك (localStorage)، ويمكنك حذف كافة صورك وبياناتك نهائياً بضغطة زر واحدة في أي وقت.",
                "Preferences and closet items stay in your local browser storage, and you can permanently erase all uploaded photos and data at any time with one click."
              )}
            </p>
          </div>

          {/* Terms of Use & Prohibited Content */}
          <div className="p-4 rounded-xl border border-[#E4E4E7] bg-white space-y-2">
            <div className="flex items-center gap-2 text-[#09090B] font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  lang,
                  "2. شروط الاستخدام وحظر المحتوى المخالف للحياء",
                  "2. Terms of Use & Strict Content Moderation"
                )}
              </span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-[#52525B]">
              <li>
                {t(
                  lang,
                  "يُحظر تماماً رفع أي صور مخلة بالحياء العام، فاضحة، غير لائقة، أو تخص أشخاصاً دون موافقتهم.",
                  "Uploading immodest, sexually explicit, inappropriate, or non-consensual photos is strictly prohibited."
                )}
              </li>
              <li>
                {t(
                  lang,
                  "يُحظر استخدام الوكيل الذكي لتوليد أو طلب مواضيع ضارة، غير قانونية، خطيرة، أو غير أخلاقية.",
                  "Generating, requesting, or automating harmful, illegal, dangerous, or unethical topics is strictly prohibited."
                )}
              </li>
              <li>
                {t(
                  lang,
                  "تطبق المنصة فلتر أمان واحتشام تلقائي بالذكاء الاصطناعي قبل حفظ أي صورة أو تنفيذ أي أمر، ويتم حظر المحتوى المخالف فوراً.",
                  "Buse AI enforces an automatic AI Safety & Modesty Filter prior to saving any image or executing any prompt; policy violations are blocked immediately."
                )}
              </li>
            </ul>
          </div>

          {/* Instant Wipe Data Section */}
          <div className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-[#09090B] text-xs">
                {t(lang, "التحكم الكامل ببياناتك", "Full Data Ownership")}
              </div>
              <p className="text-[11px] text-[#52525B] mt-0.5">
                {t(
                  lang,
                  "مسح جميع الصور الشخصية، قطع الخزانة، الذاكرة، والملاحظات المحفوظة فوراً من متصفحك.",
                  "Immediately delete all uploaded photos, wardrobe items, memories, and saved data from your browser."
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={handleWipe}
              className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(lang, "مسح بياناتي وصوري فوراً", "Wipe My Data")}</span>
            </button>
          </div>

          {wipeDone && (
            <div className="px-4 py-2.5 rounded-xl border border-[#09090B] bg-[#F4F4F5] text-[#09090B] flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  lang,
                  "تم مسح جميع بياناتك وصورك المرفوعة بنجاح من المتصفح.",
                  "All your uploaded photos and local data have been permanently wiped."
                )}
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#E4E4E7] bg-[#F8FAFC] flex flex-wrap items-center justify-end gap-3">
          {!requireConsent && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E4E4E7] bg-white hover:bg-zinc-100 text-xs text-[#09090B] font-medium"
            >
              {t(lang, "إغلاق", "Close")}
            </button>
          )}

          {(!hasConsented || requireConsent) && (
            <button
              type="button"
              onClick={onAcceptConsent}
              className="px-5 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  "أوافق على سياسة الخصوصية وشروط الاستخدام",
                  "I Accept Privacy & Safety Terms"
                )}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
