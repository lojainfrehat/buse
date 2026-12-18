import type {
  AppLang,
  BodyProfile,
  BrandVoiceProfile,
  ClosetItem,
  ConnectorItem,
  FeedItem,
  GamificationState,
  GoalPlan,
  MealReminderConfig,
  MemoryItem,
  NutritionPlanResult,
  NutritionProfile,
  PendingApprovalItem,
  PodcastEpisode,
  SavedDocNote,
  SavedOutfit,
  VoicePersonaConfig,
  WorkflowDefinition,
} from "../types";

const KEYS = {
  LANG: "buse_ai_lang_v1",
  MEMORY: "buse_ai_memory_v1",
  GOALS: "buse_ai_goals_v1",
  NOTES: "buse_ai_notes_v1",
  CONNECTORS: "buse_ai_connectors_v1",
  FEED: "buse_ai_feed_v1",
  APPROVALS: "buse_ai_approvals_v2",
  VOICE: "buse_ai_voice_persona_v1",
  BRAND_VOICE: "buse_ai_brand_voice_v1",
  USE_BRAND_VOICE: "buse_ai_use_brand_voice_v1",
  WORKFLOWS: "buse_ai_workflows_v1",
  GAMIFICATION: "buse_ai_gamification_v1",
  CLOSET: "buse_ai_closet_items_v1",
  BODY_PROFILE: "buse_ai_body_profile_v1",
  SAVED_OUTFITS: "buse_ai_saved_outfits_v1",
  PRIVACY_CONSENT: "buse_ai_privacy_consent_v1",
  PODCAST_EPISODES: "buse_ai_podcast_episodes_v1",
  NUTRITION_PROFILE: "buse_ai_nutrition_profile_v1",
  NUTRITION_PLAN: "buse_ai_nutrition_plan_v1",
  MEAL_REMINDERS: "buse_ai_meal_reminders_v1",
};

export const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: "mem-1",
    key: "الميزانية المفضلة للأدوات",
    value: "أفضّل الأدوات المجانية أو منخفضة التكلفة لإدارة المشاريع والتسويق",
    category: "عمل",
    updatedAt: "اليوم",
  },
  {
    id: "mem-2",
    key: "تفضيل الطيران والسفر",
    value: "رحلات مباشرة من الرياض إلى دبي، أفضل الرحلات الصباحية",
    category: "سفر",
    updatedAt: "اليوم",
  },
  {
    id: "mem-3",
    key: "نبرة المحتوى التسويقي",
    value: "أسلوب عربي عصري واضح، مباشر بدون مبالغة، مناسب لرواد الأعمال في الخليج",
    category: "تسويق",
    updatedAt: "اليوم",
  },
];

export const DEFAULT_CONNECTORS: ConnectorItem[] = [
  { id: "gmail", name: "Gmail", arabicRole: "البريد والرسائل الرسمية", category: "تواصل", connected: true, lastSync: "قبل 3 دقائق" },
  { id: "whatsapp", name: "WhatsApp", arabicRole: "تنبيهات ورسائل العملاء", category: "تواصل", connected: true, lastSync: "متصل الآن" },
  { id: "instagram", name: "Instagram", arabicRole: "إدارة الريلز والتفاعل", category: "تواصل اجتماعي", connected: true, lastSync: "قبل 12 دقيقة" },
  { id: "facebook", name: "Facebook", arabicRole: "صفحات الأعمال والإعلانات", category: "تواصل اجتماعي", connected: false, lastSync: "غير متصل" },
  { id: "shopify", name: "Shopify", arabicRole: "المتجر والطلبات والمخزون", category: "تجارة", connected: true, lastSync: "قبل 5 دقائق" },
  { id: "notion", name: "Notion", arabicRole: "قاعدة المعرفة والمشاريع", category: "إنتاجية", connected: true, lastSync: "قبل ساعة" },
  { id: "canva", name: "Canva", arabicRole: "قوالب التصاميم والهوية", category: "تصميم", connected: false, lastSync: "غير متصل" },
  { id: "agoda", name: "Agoda", arabicRole: "مراقبة أسعار الفنادق", category: "سفر", connected: true, lastSync: "مراقبة الأسعار نشطة" },
  { id: "careem", name: "Careem", arabicRole: "التنقل والرحلات اليومية", category: "تنقل", connected: false, lastSync: "غير متصل" },
];

export const DEFAULT_FEED: FeedItem[] = [
  {
    id: "feed-1",
    category: "price_drop",
    title: "تنبيه انخفاض أسعار فنادق دبي عبر Agoda",
    summary: "رصد الوكيل انخفاضاً بنسبة 18% في فنادق وسط مدينة دبي لعطلة نهاية الأسبوع القادمة.",
    sourceLabel: "Agoda Monitor",
    actionLabel: "مقارنة الخيارات",
    timestamp: "منذ 14 دقيقة",
    isRead: false,
  },
  {
    id: "feed-2",
    category: "goal_reminder",
    title: "متابعة تلقائية: مراجعة خطة الإطلاق الأسبوعية",
    summary: "تبقى 3 مهام غير مكتملة في خطة العمل، ويوصي Buse AI بجدولة ساعة مركزة صباح الغد لإنجاز المهمة ذات الأولوية العالية.",
    sourceLabel: "Goal Tracker",
    actionLabel: "فتح متابع الأهداف",
    timestamp: "منذ ساعة",
    isRead: false,
  },
  {
    id: "feed-3",
    category: "trend_summary",
    title: "ملخص الترند: الفيديوهات القصيرة التعليمية تتصدر التفاعل",
    summary: "تحليل أداء محتوى التجارة الإلكترونية يظهر تفوق مقاطع الريلز التي تبدأ بسؤال رقمي مباشر خلال أول ثانيتين.",
    sourceLabel: "Social Intelligence",
    actionLabel: "تحويل إلى سيناريو ريل",
    timestamp: "منذ 3 ساعات",
    isRead: true,
  },
];

export const DEFAULT_APPROVALS: PendingApprovalItem[] = [
  {
    id: "appr-init-1",
    type: "email",
    title: "إرسال بريد متابعة رسمي للعميل عبر Gmail",
    description: "مسودة بريد رسمي تتضمن ملخص الاجتماع وموعد المتابعة المقترح يوم الثلاثاء صباحاً.",
    recipientOrChannel: "sara.ahmed@company.sa",
    status: "pending",
    createdAt: "اليوم · 09:30 ص",
  },
  {
    id: "appr-init-2",
    type: "social_post",
    title: "نشر منشور تعريفي بالخدمة الجديدة على Instagram",
    description: "منشور مجدول مع وصف تسويقي متوافق مع نبرة العلامة التجارية المحفوظة في الذاكرة.",
    recipientOrChannel: "Instagram · @buse.brand",
    status: "pending",
    createdAt: "اليوم · 10:15 ص",
  },
];

export const DEFAULT_VOICE_PERSONA: VoicePersonaConfig = {
  personaName: "بوسا — المستشارة التنفيذية",
  toneDescription: "نبرة واثقة، هادئة، دافئة وواضحة، تتحدث العربية الفصحى المبسطة بإيقاع عملي سريع الاستيعاب.",
  voiceId: "Kore",
  pace: "متوازنة",
};

export const DEFAULT_WORKFLOWS: WorkflowDefinition[] = [
  {
    id: "wf-1",
    name: "رصد سعر منتج منافس وتنبيه الفريق",
    triggerTitle: "مراقبة سعر منتج",
    triggerContext: "سماعات لاسلكية فئة متوسطة في متاجر الخليج",
    steps: [
      { id: "wfs-1", title: "تحليل المنافسين", stepType: "analyze" },
      { id: "wfs-2", title: "صياغة عرض مضاد للعملاء", stepType: "draft" },
      { id: "wfs-3", title: "إرسال تنبيه للموافقات", stepType: "approval_alert" },
    ],
  },
];

export const DEFAULT_CLOSET_ITEMS: ClosetItem[] = [
  {
    id: "cl-1",
    name: "قميص كتان أبيض ناصع",
    category: "top",
    colorName: "أبيض عاجي",
    colorHex: "#f1f5f9",
    fabric: "كتان طبيعي",
    season: "صيفي / ربيعي",
    styleTags: ["كلاسيك", "مينيمال", "عمل"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-2",
    name: "تيشيرت قطني أسود مريح",
    category: "top",
    colorName: "أسود فاحم",
    colorHex: "#1e293b",
    fabric: "قطن ممشط",
    season: "كل المواسم",
    styleTags: ["كاجوال", "ستريت وير", "يومي"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-3",
    name: "بليزر كحلي مقصوص بأناقة",
    category: "outerwear",
    colorName: "أزرق كحلي",
    colorHex: "#1e3a8a",
    fabric: "صوف خفيف",
    season: "خريفي / شتوي",
    styleTags: ["رسمي", "Old Money", "اجتماعات"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-4",
    name: "بنطلون قماش بيج بخصر مرتفع",
    category: "bottom",
    colorName: "بيج رملي",
    colorHex: "#d6c5a9",
    fabric: "تويل قطني",
    season: "كل المواسم",
    styleTags: ["أنيق", "جامعة/عمل", "Pinterest"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-5",
    name: "بنطلون دينيم أزرق داكن",
    category: "bottom",
    colorName: "أزرق دينيم",
    colorHex: "#334155",
    fabric: "دينيم",
    season: "كل المواسم",
    styleTags: ["كاجوال", "سفر", "يومي"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-6",
    name: "حذاء لوفر جلدي بني",
    category: "shoes",
    colorName: "بني كستنائي",
    colorHex: "#78350f",
    fabric: "جلد طبيعي",
    season: "كل المواسم",
    styleTags: ["رسمي", "Old Money", "أنيق"],
    createdAt: "قطعة افتراضية",
  },
  {
    id: "cl-7",
    name: "ساعة كلاسيكية وحقيبة جلدية ميني",
    category: "accessory",
    colorName: "ذهبي / أسود",
    colorHex: "#ca8a04",
    fabric: "معدن وجلد",
    season: "كل المواسم",
    styleTags: ["تفاصيل", "سهرة", "فخامة"],
    createdAt: "قطعة افتراضية",
  },
];

export const DEFAULT_BODY_PROFILE: BodyProfile = {
  skinToneHex: "#d4a373",
  skinToneLabel: "حنطي دافئ",
  build: "متناسق",
  height: "متوسط",
  styleVibe: "Minimal & Old Money",
};

export const DEFAULT_NUTRITION_PROFILE: NutritionProfile = {
  currentWeightKg: 72,
  targetWeightKg: 66,
  heightCm: 168,
  age: 26,
  biologicalSex: "female",
  activityLevel: "moderate",
  goal: "healthy_loss",
  allergiesAndAvoid: "",
  currency: "SAR",
};

export const DEFAULT_MEAL_REMINDERS: MealReminderConfig = {
  enabled: false,
  breakfastTime: "08:30",
  lunchTime: "13:30",
  snackTime: "17:00",
  dinnerTime: "20:00",
  waterIntervalMinutes: 90,
  sentSlotsToday: [],
};

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getInitialGamification(): GamificationState {
  const saved = safeRead<GamificationState | null>(KEYS.GAMIFICATION, null);
  const today = getTodayIso();
  if (!saved) {
    const fresh: GamificationState = {
      xp: 60,
      streakDays: 1,
      lastActiveDate: today,
      actionsCompleted: 2,
    };
    safeWrite(KEYS.GAMIFICATION, fresh);
    return fresh;
  }
  if (saved.lastActiveDate !== today) {
    const last = new Date(saved.lastActiveDate);
    const curr = new Date(today);
    const diffDays = Math.round((curr.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
    const updated: GamificationState = {
      ...saved,
      streakDays: diffDays === 1 ? saved.streakDays + 1 : 1,
      lastActiveDate: today,
    };
    safeWrite(KEYS.GAMIFICATION, updated);
    return updated;
  }
  return saved;
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export const storage = {
  getLang: () => safeRead<AppLang>(KEYS.LANG, "ar"),
  setLang: (lang: AppLang) => safeWrite(KEYS.LANG, lang),

  getMemories: () => safeRead<MemoryItem[]>(KEYS.MEMORY, DEFAULT_MEMORIES),
  setMemories: (items: MemoryItem[]) => safeWrite(KEYS.MEMORY, items),

  getGoals: () => safeRead<GoalPlan[]>(KEYS.GOALS, []),
  setGoals: (goals: GoalPlan[]) => safeWrite(KEYS.GOALS, goals),

  getNotes: () => safeRead<SavedDocNote[]>(KEYS.NOTES, []),
  setNotes: (notes: SavedDocNote[]) => safeWrite(KEYS.NOTES, notes),

  getConnectors: () => safeRead<ConnectorItem[]>(KEYS.CONNECTORS, DEFAULT_CONNECTORS),
  setConnectors: (items: ConnectorItem[]) => safeWrite(KEYS.CONNECTORS, items),

  getFeed: () => safeRead<FeedItem[]>(KEYS.FEED, DEFAULT_FEED),
  setFeed: (items: FeedItem[]) => safeWrite(KEYS.FEED, items),

  getApprovals: () => safeRead<PendingApprovalItem[]>(KEYS.APPROVALS, DEFAULT_APPROVALS),
  setApprovals: (items: PendingApprovalItem[]) => safeWrite(KEYS.APPROVALS, items),

  getVoicePersona: () => safeRead<VoicePersonaConfig>(KEYS.VOICE, DEFAULT_VOICE_PERSONA),
  setVoicePersona: (cfg: VoicePersonaConfig) => safeWrite(KEYS.VOICE, cfg),

  getBrandVoice: () => safeRead<BrandVoiceProfile | null>(KEYS.BRAND_VOICE, null),
  setBrandVoice: (profile: BrandVoiceProfile | null) => safeWrite(KEYS.BRAND_VOICE, profile),

  getUseBrandVoice: () => safeRead<boolean>(KEYS.USE_BRAND_VOICE, false),
  setUseBrandVoice: (val: boolean) => safeWrite(KEYS.USE_BRAND_VOICE, val),

  getWorkflows: () => safeRead<WorkflowDefinition[]>(KEYS.WORKFLOWS, DEFAULT_WORKFLOWS),
  setWorkflows: (items: WorkflowDefinition[]) => safeWrite(KEYS.WORKFLOWS, items),

  getGamification: getInitialGamification,
  setGamification: (state: GamificationState) => safeWrite(KEYS.GAMIFICATION, state),

  getCloset: () => safeRead<ClosetItem[]>(KEYS.CLOSET, DEFAULT_CLOSET_ITEMS),
  setCloset: (items: ClosetItem[]) => safeWrite(KEYS.CLOSET, items),

  getBodyProfile: () => safeRead<BodyProfile>(KEYS.BODY_PROFILE, DEFAULT_BODY_PROFILE),
  setBodyProfile: (profile: BodyProfile) => safeWrite(KEYS.BODY_PROFILE, profile),

  getSavedOutfits: () => safeRead<SavedOutfit[]>(KEYS.SAVED_OUTFITS, []),
  setSavedOutfits: (outfits: SavedOutfit[]) => safeWrite(KEYS.SAVED_OUTFITS, outfits),

  getPrivacyConsent: () => safeRead<boolean>(KEYS.PRIVACY_CONSENT, false),
  setPrivacyConsent: (accepted: boolean) => safeWrite(KEYS.PRIVACY_CONSENT, accepted),

  getPodcastEpisodes: () => safeRead<PodcastEpisode[]>(KEYS.PODCAST_EPISODES, []),
  setPodcastEpisodes: (episodes: PodcastEpisode[]) => safeWrite(KEYS.PODCAST_EPISODES, episodes),

  getNutritionProfile: () =>
    safeRead<NutritionProfile>(KEYS.NUTRITION_PROFILE, DEFAULT_NUTRITION_PROFILE),
  setNutritionProfile: (profile: NutritionProfile) => safeWrite(KEYS.NUTRITION_PROFILE, profile),

  getNutritionPlan: () => safeRead<NutritionPlanResult | null>(KEYS.NUTRITION_PLAN, null),
  setNutritionPlan: (plan: NutritionPlanResult | null) => safeWrite(KEYS.NUTRITION_PLAN, plan),

  getMealReminders: () =>
    safeRead<MealReminderConfig>(KEYS.MEAL_REMINDERS, DEFAULT_MEAL_REMINDERS),
  setMealReminders: (cfg: MealReminderConfig) => safeWrite(KEYS.MEAL_REMINDERS, cfg),

  wipeAllUserData: () => {
    try {
      Object.values(KEYS).forEach((k) => {
        if (k !== KEYS.LANG) localStorage.removeItem(k);
      });
    } catch {
      // Ignore storage errors
    }
  },
};
