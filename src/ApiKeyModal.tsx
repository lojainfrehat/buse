import { useState } from "react";
import { Check, KeyRound, Trash2, X } from "lucide-react";
import type { AppLang } from "../types";
import { t } from "../utils/i18n";

interface ApiKeyModalProps {
  lang: AppLang;
  open: boolean;
  onClose: () => void;
}

export function ApiKeyModal({ lang, open, onClose }: ApiKeyModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState(() => {
    try {
      return localStorage.getItem("buse_ai_groq_api_key_v1") || "";
    } catch {
      return "";
    }
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!open) return null;

  function handleSave() {
    const trimmed = apiKeyInput.trim();
    try {
      if (trimmed) {
        localStorage.setItem("buse_ai_groq_api_key_v1", trimmed);
      } else {
        localStorage.removeItem("buse_ai_groq_api_key_v1");
      }
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 900);
    } catch {
      // Ignore storage errors
    }
  }

  function handleClear() {
    setApiKeyInput("");
    try {
      localStorage.removeItem("buse_ai_groq_api_key_v1");
    } catch {
      // Ignore
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-modal-title"
        className="w-full max-w-md rounded-2xl bg-white border border-[#E5E5E5] shadow-2xl p-6 space-y-5 text-[#09090B]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F4F4F5] border border-[#E5E5E5]">
              <KeyRound className="w-5 h-5 text-[#09090B]" strokeWidth={1.5} />
            </div>
            <div>
              <h2 id="api-key-modal-title" className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "مفتاح Groq API المجاني", "Free Groq API Key")}
              </h2>
              <p className="text-xs text-[#52525B]">
                {t(
                  lang,
                  "تشغيل محرك الذكاء الاصطناعي Llama 3.1 8B Instant (مجاني)",
                  "Powered by Llama 3.1 8B Instant (Free Tier)"
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, "إغلاق", "Close")}
            className="p-1.5 rounded-lg hover:bg-zinc-100 text-[#52525B] hover:text-[#09090B] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-3 text-xs text-[#52525B] leading-relaxed">
          <p>
            {t(
              lang,
              "الصق مفتاح Groq API الخاص بك (يبدأ بـ gsk_...) لتشغيل كافة ميزات Buse AI مجاناً عبر نموذج Llama 3.1 8B Instant السريع.",
              "Paste your free Groq API key (starting with gsk_...) to power all Buse AI features with the fast Llama 3.1 8B Instant."
            )}
          </p>
          <a
            href="https://console.groq.com/keys"
            target="_blank"
            rel="noreferrer"
            className="inline-block text-[#09090B] font-medium underline underline-offset-4 hover:opacity-80"
          >
            {t(lang, "احصل على مفتاح مجاني من Groq Console ↗", "Get a free key from Groq Console ↗")}
          </a>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#09090B]">
            {t(lang, "مفتاح Groq API", "Groq API Key")}
          </label>
          <div className="relative">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="gsk_..."
              className="w-full bg-[#F9F9F9] border border-[#E5E5E5] rounded-xl px-4 py-2.5 text-sm font-mono text-[#09090B] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B]"
            />
          </div>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-zinc-100 text-xs font-medium text-[#09090B]">
            <Check className="w-4 h-4 text-[#09090B]" />
            <span>{t(lang, "تم حفظ مفتاح Groq بنجاح!", "Groq API key saved successfully!")}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[#E5E5E5]">
          <button
            type="button"
            onClick={handleClear}
            className="px-3 py-2 rounded-xl text-xs font-medium text-[#52525B] hover:text-red-600 hover:bg-red-50 flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t(lang, "حذف المفتاح", "Clear Key")}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white hover:bg-zinc-50 text-xs font-medium text-[#09090B] transition-colors"
            >
              {t(lang, "إلغاء", "Cancel")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-2 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t(lang, "حفظ المفتاح", "Save Key")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
