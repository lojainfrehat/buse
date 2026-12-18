import type {
  AppLang,
  BodyProfile,
  ClosetItem,
  ConnectorItem,
  FeedItem,
  GamificationState,
  MemoryItem,
  PendingApprovalItem,
  VoicePersonaConfig,
  WorkflowDefinition,
} from "../types";

export interface LevelInfo {
  level: number;
  titleAr: string;
  titleEn: string;
  minXp: number;
  nextXp: number;
}

const LEVELS: LevelInfo[] = [
  { level: 1, titleAr: "مستكشف", titleEn: "Explorer", minXp: 0, nextXp: 100 },
  { level: 2, titleAr: "صانع محتوى", titleEn: "Creator", minXp: 100, nextXp: 250 },
  { level: 3, titleAr: "استراتيجي", titleEn: "Strategist", minXp: 250, nextXp: 500 },
  { level: 4, titleAr: "خبير أتمتة", titleEn: "Automation Pro", minXp: 500, nextXp: 900 },
  { level: 5, titleAr: "قائد أعمال", titleEn: "Business Leader", minXp: 900, nextXp: 1500 },
];

export function computeLevel(gamification: GamificationState): {
  current: LevelInfo;
  progressPct: number;
  xpInLevel: number;
  xpSpan: number;
} {
  let current = LEVELS[0];
  for (const lvl of LEVELS) {
    if (gamification.xp >= lvl.minXp) current = lvl;
  }
  const xpSpan = Math.max(1, current.nextXp - current.minXp);
  const xpInLevel = Math.max(0, gamification.xp - current.minXp);
  const progressPct = Math.min(100, Math.round((xpInLevel / xpSpan) * 100));
  return { current, progressPct, xpInLevel, xpSpan };
}

export function t(lang: AppLang, ar: string, en: string): string {
  return lang === "en" ? en : ar;
}

const MEMORY_SEED_EN: Record<
  string,
  { key: string; value: string; category: string; updatedAt: string }
> = {
  "mem-1": {
    key: "Preferred Tools Budget",
    value: "I prefer free or low-cost tools for project management and marketing",
    category: "Work",
    updatedAt: "Today",
  },
  "mem-2": {
    key: "Flight & Travel Preference",
    value: "Direct flights from Riyadh to Dubai; I prefer morning departures",
    category: "Travel",
    updatedAt: "Today",
  },
  "mem-3": {
    key: "Marketing Content Tone",
    value: "Modern, clear, direct without fluff, tailored for founders and creators",
    category: "Marketing",
    updatedAt: "Today",
  },
};

const CATEGORY_EN: Record<string, string> = {
  عمل: "Work",
  سفر: "Travel",
  تسويق: "Marketing",
  مالية: "Finance",
  شخصي: "Personal",
};

export function localizeMemoryItem(item: MemoryItem, lang: AppLang): MemoryItem {
  if (lang === "ar") return item;
  const seed = MEMORY_SEED_EN[item.id];
  return {
    ...item,
    key: seed && /[\u0600-\u06FF]/.test(item.key) ? seed.key : item.key,
    value: seed && /[\u0600-\u06FF]/.test(item.value) ? seed.value : item.value,
    category: CATEGORY_EN[item.category] ?? item.category,
    updatedAt: item.updatedAt === "اليوم" ? "Today" : item.updatedAt,
  };
}

const CONNECTOR_SEED_EN: Record<string, { role: string; category: string }> = {
  gmail: { role: "Official email & business messages", category: "Communication" },
  whatsapp: { role: "Client alerts & chat updates", category: "Communication" },
  instagram: { role: "Reels workflow & engagement", category: "Social Media" },
  facebook: { role: "Business pages & ad accounts", category: "Social Media" },
  shopify: { role: "Storefront, orders & inventory", category: "Commerce" },
  notion: { role: "Knowledge base & projects", category: "Productivity" },
  canva: { role: "Design templates & brand kit", category: "Design" },
  agoda: { role: "Hotel price drop monitoring", category: "Travel" },
  careem: { role: "Daily rides & mobility", category: "Mobility" },
};

const SYNC_TEXT_EN: Record<string, string> = {
  "قبل 3 دقائق": "3 mins ago",
  "متصل الآن": "Connected now",
  "قبل 12 دقيقة": "12 mins ago",
  "غير متصل": "Disconnected",
  "قبل 5 دقائق": "5 mins ago",
  "قبل ساعة": "1 hour ago",
  "مراقبة الأسعار نشطة": "Price monitor active",
};

export function localizeConnector(conn: ConnectorItem, lang: AppLang): ConnectorItem {
  if (lang === "ar") {
    return {
      ...conn,
      lastSync:
        conn.lastSync === "Connected now"
          ? "متصل الآن"
          : conn.lastSync === "Disconnected"
            ? "غير متصل"
            : conn.lastSync,
    };
  }
  const seed = CONNECTOR_SEED_EN[conn.id];
  return {
    ...conn,
    arabicRole: seed ? seed.role : conn.arabicRole,
    category: seed ? seed.category : conn.category,
    lastSync: SYNC_TEXT_EN[conn.lastSync] ?? conn.lastSync,
  };
}

const FEED_SEED_EN: Record<
  string,
  { title: string; summary: string; actionLabel: string; timestamp: string }
> = {
  "feed-1": {
    title: "Dubai Hotel Price Drop Alert via Agoda",
    summary: "Buse AI detected an 18% price drop on downtown Dubai hotels for this coming weekend.",
    actionLabel: "Compare Options",
    timestamp: "14 mins ago",
  },
  "feed-2": {
    title: "Auto Follow-up: Weekly Launch Plan Review",
    summary:
      "3 tasks remain open in your Goal Tracker. Buse AI recommends blocking 1 focus hour tomorrow morning for the top-priority item.",
    actionLabel: "Open Goal Tracker",
    timestamp: "1 hour ago",
  },
  "feed-3": {
    title: "Trend Brief: Short Educational Reels Lead Engagement",
    summary:
      "E-commerce content analysis shows short reels starting with a specific metric hook in the first 2 seconds outperform average views.",
    actionLabel: "Convert to Reel Script",
    timestamp: "3 hours ago",
  },
};

export function localizeFeedItem(item: FeedItem, lang: AppLang): FeedItem {
  if (lang === "ar") return item;
  const seed = FEED_SEED_EN[item.id];
  if (seed) {
    return {
      ...item,
      title: /[\u0600-\u06FF]/.test(item.title) ? seed.title : item.title,
      summary: /[\u0600-\u06FF]/.test(item.summary) ? seed.summary : item.summary,
      actionLabel: /[\u0600-\u06FF]/.test(item.actionLabel) ? seed.actionLabel : item.actionLabel,
      timestamp: /[\u0600-\u06FF]/.test(item.timestamp) ? seed.timestamp : item.timestamp,
    };
  }
  return {
    ...item,
    timestamp: item.timestamp === "الآن" ? "Just now" : item.timestamp,
  };
}

const APPROVAL_SEED_EN: Record<
  string,
  { title: string; description: string; createdAt: string }
> = {
  "appr-init-1": {
    title: "Send official client follow-up email via Gmail",
    description:
      "Formal email draft summarizing meeting outcomes and proposing a Tuesday morning follow-up slot.",
    createdAt: "Today · 09:30 AM",
  },
  "appr-init-2": {
    title: "Publish new service announcement post on Instagram",
    description:
      "Scheduled post with marketing caption aligned with the brand tone stored in your Memory.",
    createdAt: "Today · 10:15 AM",
  },
};

export function localizeApprovalItem(
  item: PendingApprovalItem,
  lang: AppLang
): PendingApprovalItem {
  if (lang === "ar") return item;
  const seed = APPROVAL_SEED_EN[item.id];
  if (!seed) return item;
  return {
    ...item,
    title: /[\u0600-\u06FF]/.test(item.title) ? seed.title : item.title,
    description: /[\u0600-\u06FF]/.test(item.description) ? seed.description : item.description,
    createdAt: /[\u0600-\u06FF]/.test(item.createdAt) ? seed.createdAt : item.createdAt,
  };
}

export function localizeVoicePersona(cfg: VoicePersonaConfig, lang: AppLang): VoicePersonaConfig {
  if (lang === "ar") return cfg;
  return {
    ...cfg,
    personaName:
      cfg.personaName === "بوسا — المستشارة التنفيذية"
        ? "Buse — Executive Advisor"
        : cfg.personaName,
    toneDescription: /[\u0600-\u06FF]/.test(cfg.toneDescription)
      ? "Confident, calm, warm, and concise executive tone with clear pacing."
      : cfg.toneDescription,
  };
}

const WORKFLOW_SEED_EN: Record<
  string,
  { name: string; triggerContext: string; steps: Record<string, string> }
> = {
  "wf-1": {
    name: "Monitor Competitor Price & Alert Team",
    triggerContext: "Mid-range wireless earbuds across regional stores",
    steps: {
      "wfs-1": "Analyze Competitors",
      "wfs-2": "Draft Counter-Offer for Customers",
      "wfs-3": "Send Alert to Approvals",
    },
  },
};

export function localizeWorkflow(wf: WorkflowDefinition, lang: AppLang): WorkflowDefinition {
  if (lang === "ar") return wf;
  const seed = WORKFLOW_SEED_EN[wf.id];
  if (!seed) return wf;
  return {
    ...wf,
    name: /[\u0600-\u06FF]/.test(wf.name) ? seed.name : wf.name,
    triggerContext: /[\u0600-\u06FF]/.test(wf.triggerContext)
      ? seed.triggerContext
      : wf.triggerContext,
    steps: wf.steps.map((s) => ({
      ...s,
      title: seed.steps[s.id] && /[\u0600-\u06FF]/.test(s.title) ? seed.steps[s.id] : s.title,
    })),
  };
}

const CLOSET_SEED_EN: Record<
  string,
  { name: string; colorName: string; fabric: string; season: string; createdAt: string }
> = {
  "cl-1": {
    name: "Crisp White Linen Shirt",
    colorName: "Ivory White",
    fabric: "Natural Linen",
    season: "Summer / Spring",
    createdAt: "Default Item",
  },
  "cl-2": {
    name: "Relaxed Black Cotton Tee",
    colorName: "Jet Black",
    fabric: "Combed Cotton",
    season: "All Seasons",
    createdAt: "Default Item",
  },
  "cl-3": {
    name: "Tailored Navy Blazer",
    colorName: "Navy Blue",
    fabric: "Lightweight Wool",
    season: "Autumn / Winter",
    createdAt: "Default Item",
  },
  "cl-4": {
    name: "High-Waisted Beige Trousers",
    colorName: "Sand Beige",
    fabric: "Cotton Twill",
    season: "All Seasons",
    createdAt: "Default Item",
  },
  "cl-5": {
    name: "Dark Indigo Denim Jeans",
    colorName: "Indigo Denim",
    fabric: "Denim",
    season: "All Seasons",
    createdAt: "Default Item",
  },
  "cl-6": {
    name: "Brown Leather Loafers",
    colorName: "Chestnut Brown",
    fabric: "Genuine Leather",
    season: "All Seasons",
    createdAt: "Default Item",
  },
  "cl-7": {
    name: "Classic Watch & Mini Leather Bag",
    colorName: "Gold / Black",
    fabric: "Metal & Leather",
    season: "All Seasons",
    createdAt: "Default Item",
  },
};

export function localizeClosetItem(item: ClosetItem, lang: AppLang): ClosetItem {
  if (lang === "ar") return item;
  const seed = CLOSET_SEED_EN[item.id];
  if (!seed) {
    return {
      ...item,
      season: item.season === "كل المواسم" ? "All Seasons" : item.season,
      fabric: item.fabric === "قطن" ? "Cotton" : item.fabric,
      createdAt: item.createdAt === "اليوم" ? "Today" : item.createdAt,
    };
  }
  return {
    ...item,
    name: /[\u0600-\u06FF]/.test(item.name) ? seed.name : item.name,
    colorName: /[\u0600-\u06FF]/.test(item.colorName) ? seed.colorName : item.colorName,
    fabric: /[\u0600-\u06FF]/.test(item.fabric) ? seed.fabric : item.fabric,
    season: /[\u0600-\u06FF]/.test(item.season) ? seed.season : item.season,
    createdAt: seed.createdAt,
  };
}

const SKIN_TONE_EN: Record<string, string> = {
  "فاتح دافئ": "Fair Warm",
  "متوسط فاتح": "Light Medium",
  "حنطي دافئ": "Golden Olive",
  برونزي: "Tan Bronze",
  "أسمر غني": "Rich Deep",
};

export function localizeBodyProfile(profile: BodyProfile, lang: AppLang): BodyProfile {
  if (lang === "ar") return profile;
  return {
    ...profile,
    skinToneLabel: SKIN_TONE_EN[profile.skinToneLabel] ?? profile.skinToneLabel,
  };
}
