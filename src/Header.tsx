import { Globe, KeyRound, Menu, PanelLeftOpen, PanelRightOpen, ShieldCheck, Sparkles } from "lucide-react";
import type { AppLang } from "../types";
import { t } from "../utils/i18n";

interface HeaderProps {
  lang: AppLang;
  onToggleLang: () => void;
  onToggleMobileMenu: () => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenPrivacy: () => void;
  onOpenApiKey: () => void;
  planTier: "Free" | "Pro";
  onTogglePlanTier: () => void;
}

export function Header({
  lang,
  onToggleLang,
  onToggleMobileMenu,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenPrivacy,
  onOpenApiKey,
  planTier,
  onTogglePlanTier,
}: HeaderProps) {
  const ExpandIcon = lang === "ar" ? PanelRightOpen : PanelLeftOpen;

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Start: Sidebar Reopen / Mobile Menu */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          aria-label={t(lang, "فتح القائمة الجانبية", "Open navigation menu")}
          className="lg:hidden p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
        >
          <Menu className="w-[18px] h-[18px]" strokeWidth={1.5} />
        </button>

        {sidebarCollapsed && (
          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={onExpandSidebar}
              aria-label={t(lang, "إظهار القائمة الجانبية", "Show sidebar")}
              className="p-2 rounded-lg text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100 transition-colors"
            >
              <ExpandIcon className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <span className="font-display text-base font-bold tracking-tight text-[#09090B]">
              Buse AI
            </span>
          </div>
        )}
      </div>

      {/* End: Minimal Controls Only (API Key Button, Language Toggle, Free/Pro Plan Badge, Privacy Policy) */}
      <div className="flex items-center gap-2 shrink-0">
        {false && (<button
          type="button"
          onClick={onOpenApiKey}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-zinc-100 text-xs font-medium text-[#09090B] transition-colors whitespace-nowrap"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={1.5} />
          <span>{t(lang, "مفتاح API", "API Key")}</span>
        </button>
        )}

        <button
          type="button"
          onClick={onTogglePlanTier}
          title={t(lang, "باقة التشغيل المجانية الكاملة من Buse AI", "Full free-tier access powered by Buse AI")}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-[#F9F9F9] hover:bg-zinc-100 text-xs font-medium text-[#09090B] transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={1.5} />
          <span>{planTier === "Pro" ? "Pro · Groq Llama" : t(lang, "مجاني Free", "Free Plan")}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPrivacy}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-zinc-100 text-xs font-medium text-[#52525B] hover:text-[#09090B] transition-colors whitespace-nowrap"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={1.5} />
          <span>{t(lang, "سياسة الخصوصية", "Privacy Policy")}</span>
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-zinc-100 text-xs font-semibold text-[#09090B] transition-colors whitespace-nowrap"
        >
          <Globe className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={1.5} />
          <span>{lang === "ar" ? "English" : "العربية"}</span>
        </button>
      </div>
    </header>
  );
}
