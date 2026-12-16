import { Activity, Plug, Workflow } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  AppLang,
  BrandVoiceProfile,
  ConnectorItem,
  FeedItem,
  GoalPlan,
  MemoryItem,
  PendingApprovalItem,
  WorkflowDefinition,
  WorkspaceId,
} from "../../types";
import { t } from "../../utils/i18n";
import { AutomationsVaultWorkspace } from "./AutomationsVaultWorkspace";
import { BusinessSocialWorkspace, type BusinessSubTab } from "./BusinessSocialWorkspace";
import { FeedWorkspace } from "./FeedWorkspace";

export type HubSection = "automations" | "connectors" | "feed";

interface ConnectorsAutomationsWorkspaceProps {
  lang: AppLang;
  initialSection?: HubSection;
  sectionNonce?: number;
  initialBusinessTab?: BusinessSubTab;
  businessTabNonce?: number;
  memories: MemoryItem[];
  goals: GoalPlan[];
  workflows: WorkflowDefinition[];
  onSaveWorkflows: (items: WorkflowDefinition[]) => void;
  connectors: ConnectorItem[];
  onToggleConnector: (id: string) => void;
  feed: FeedItem[];
  onSaveFeed: (items: FeedItem[]) => void;
  brandVoice: BrandVoiceProfile | null;
  onSaveBrandVoice: (profile: BrandVoiceProfile) => void;
  useBrandVoice: boolean;
  onToggleBrandVoice: () => void;
  onAddApproval: (item: Omit<PendingApprovalItem, "id" | "status" | "createdAt">) => void;
  onAwardXp: (amount: number, reason: string) => void;
  onNavigate: (ws: WorkspaceId) => void;
}

export function ConnectorsAutomationsWorkspace({
  lang,
  initialSection = "automations",
  sectionNonce = 0,
  initialBusinessTab = "voice_cloner",
  businessTabNonce = 0,
  memories,
  goals,
  workflows,
  onSaveWorkflows,
  connectors,
  onToggleConnector,
  feed,
  onSaveFeed,
  brandVoice,
  onSaveBrandVoice,
  useBrandVoice,
  onToggleBrandVoice,
  onAddApproval,
  onAwardXp,
  onNavigate,
}: ConnectorsAutomationsWorkspaceProps) {
  const [section, setSection] = useState<HubSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, sectionNonce]);

  const unreadFeedCount = feed.filter((f) => !f.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
        <button
          type="button"
          onClick={() => setSection("automations")}
          className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
            section === "automations"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Workflow className="w-4 h-4" strokeWidth={1.5} />
          <span>{t(lang, "مسارات الأتمتة والقوالب", "Workflows & Pro Vault")}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection("connectors")}
          className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
            section === "connectors"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Plug className="w-4 h-4" strokeWidth={1.5} />
          <span>{t(lang, "الإضافات، صانع الألعاب والأعمال", "Connectors, Game Maker & Ads")}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection("feed")}
          className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
            section === "feed"
              ? "bg-[#09090B] text-white"
              : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
          }`}
        >
          <Activity className="w-4 h-4" strokeWidth={1.5} />
          <span>
            {t(lang, "موجز الخلفية 24/7", "The Feed 24/7")}
            {unreadFeedCount > 0 ? ` (${unreadFeedCount})` : ""}
          </span>
        </button>
      </div>

      {section === "automations" && (
        <AutomationsVaultWorkspace
          lang={lang}
          memories={memories}
          workflows={workflows}
          onSaveWorkflows={onSaveWorkflows}
          brandVoice={brandVoice}
          useBrandVoice={useBrandVoice}
          onAddApproval={onAddApproval}
          onAwardXp={onAwardXp}
        />
      )}

      {section === "connectors" && (
        <BusinessSocialWorkspace
          lang={lang}
          initialTab={initialBusinessTab}
          tabNonce={businessTabNonce}
          memories={memories}
          connectors={connectors}
          onToggleConnector={onToggleConnector}
          brandVoice={brandVoice}
          onSaveBrandVoice={onSaveBrandVoice}
          useBrandVoice={useBrandVoice}
          onToggleBrandVoice={onToggleBrandVoice}
          onAwardXp={onAwardXp}
        />
      )}

      {section === "feed" && (
        <FeedWorkspace
          lang={lang}
          feed={feed}
          onSaveFeed={onSaveFeed}
          memories={memories}
          goals={goals}
          connectors={connectors}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
