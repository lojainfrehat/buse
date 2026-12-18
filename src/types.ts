export type AppLang = "ar" | "en";

export type WorkspaceId =
  | "agent"
  | "smart-tools"
  | "media"
  | "closet"
  | "podcast"
  | "nutrition"
  | "library"
  | "automations"
  | "business"
  | "feed"
  | "security"
  | "expense-tracker";

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  category: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  usedMemoryKeys?: string[];
  approvalCreatedTitle?: string;
}

export interface GoalStep {
  id: string;
  title: string;
  detail: string;
  dueLabel: string;
  priority: "عالية" | "متوسطة" | "منخفضة";
  completed: boolean;
}

export interface GoalPlan {
  id: string;
  goalTitle: string;
  strategySummary: string;
  steps: GoalStep[];
  followUpRules: string[];
  createdAt: string;
}

export interface CustomToolInput {
  name: string;
  label: string;
  type: "number" | "text" | "select";
  defaultValue: string;
  options?: string[];
}

export interface CustomToolDefinition {
  toolName: string;
  description: string;
  inputs: CustomToolInput[];
  formulaExplanation: string;
  jsBody: string;
}

export interface CustomToolResult {
  primaryResult: string;
  unit?: string;
  breakdown?: Array<{ label: string; value: string }>;
}

export interface ResearchRow {
  optionName: string;
  provider: string;
  priceDisplay: string;
  rating: string;
  pros: string;
  cons: string;
  verdict: string;
}

export interface ResearchComparison {
  title: string;
  summary: string;
  bestPickName: string;
  bestPickReason: string;
  rows: ResearchRow[];
}

export interface SavedDocNote {
  id: string;
  fileName: string;
  title: string;
  executiveSummary: string;
  keyDataPoints: Array<{ label: string; value: string }>;
  actionItems: string[];
  savedAt: string;
}

export interface ConnectorItem {
  id: string;
  name: string;
  arabicRole: string;
  category: string;
  connected: boolean;
  lastSync: string;
}

export interface FeedItem {
  id: string;
  category: "price_drop" | "goal_reminder" | "trend_summary" | "automation_alert";
  title: string;
  summary: string;
  sourceLabel: string;
  actionLabel: string;
  timestamp: string;
  isRead: boolean;
}

export type SensitiveActionType = "email" | "social_post" | "call";

export interface PendingApprovalItem {
  id: string;
  type: SensitiveActionType;
  title: string;
  description: string;
  recipientOrChannel: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  resolvedAt?: string;
}

export interface VoicePersonaConfig {
  personaName: string;
  toneDescription: string;
  voiceId: "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";
  pace: "هادئة" | "متوازنة" | "سريعة";
}

export interface BrandVoiceProfile {
  profileName: string;
  toneSummary: string;
  vocabularyTraits: string[];
  sentenceStructure: string;
  signatureHooks: string[];
  systemDirective: string;
  samplesPreview: string;
  updatedAt: string;
}

export interface WorkflowActionStep {
  id: string;
  title: string;
  stepType: "analyze" | "draft" | "strategy" | "approval_alert";
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  triggerTitle: string;
  triggerContext: string;
  steps: WorkflowActionStep[];
}

export interface GamificationState {
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  actionsCompleted: number;
}

export type ClosetCategory = "top" | "bottom" | "outerwear" | "shoes" | "accessory";

export interface ClosetItem {
  id: string;
  name: string;
  category: ClosetCategory;
  colorName: string;
  colorHex: string;
  fabric: string;
  season: string;
  styleTags: string[];
  imageDataUrl?: string;
  createdAt: string;
}

export interface BodyProfile {
  facePhotoUrl?: string;
  skinToneHex: string;
  skinToneLabel: string;
  build: "نحيف" | "متناسق" | "ممتلئ" | "عريض المنكبين";
  height: "قصير" | "متوسط" | "طويل";
  styleVibe: string;
}

export interface MatchedOutfit {
  lookTitle: string;
  aestheticTag: string;
  topId?: string | null;
  bottomId?: string | null;
  outerwearId?: string | null;
  shoesId?: string | null;
  accessoryId?: string | null;
  colorHarmonyNote: string;
  cutAndBodyFitNote: string;
  missingPieceSuggestion: string;
  paletteHexes: string[];
}

export interface SavedOutfit {
  id: string;
  lookTitle: string;
  aestheticTag: string;
  topId?: string | null;
  bottomId?: string | null;
  outerwearId?: string | null;
  shoesId?: string | null;
  accessoryId?: string | null;
  note: string;
  savedAt: string;
}

export type PodcastVibe = "deep_dive" | "quick_3min" | "storytelling";

export interface PodcastHost {
  id: string;
  name: string;
  personality: string;
  voiceTone: string;
  accentHex: string;
  pitch: number;
  rate: number;
}

export interface PodcastDialogueLine {
  id: string;
  speakerId: string;
  speakerName: string;
  roleLabel: string;
  text: string;
  reactionTag?: string;
  pauseAfterMs: number;
}

export interface PodcastEpisode {
  id: string;
  episodeTitle: string;
  episodeSubtitle: string;
  vibe: PodcastVibe;
  estimatedDuration: string;
  hosts: PodcastHost[];
  lines: PodcastDialogueLine[];
  createdAt: string;
}

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type NutritionGoal = "healthy_loss" | "muscle_gain" | "energy_wellness";

export interface NutritionProfile {
  currentWeightKg: number;
  targetWeightKg: number;
  heightCm: number;
  age: number;
  biologicalSex: "female" | "male";
  activityLevel: ActivityLevel;
  goal: NutritionGoal;
  allergiesAndAvoid: string;
  currency: string;
}

export interface NutritionMealItem {
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  mealLabelAr: string;
  mealLabelEn: string;
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  prepTip: string;
}

export interface NutritionDayPlan {
  dayIndex: number;
  dayNameAr: string;
  dayNameEn: string;
  meals: NutritionMealItem[];
}

export type GroceryCategory =
  | "vegetables_fruits"
  | "proteins"
  | "grains_dairy"
  | "spices_oils";

export interface GroceryItem {
  id: string;
  name: string;
  quantity: string;
  category: GroceryCategory;
  checked: boolean;
}

export interface NutritionPlanResult {
  id: string;
  dailyCalories: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  hydrationLiters: number;
  safetySummary: string;
  estimatedWeeklyBudget: string;
  days: NutritionDayPlan[];
  groceryList: GroceryItem[];
  createdAt: string;
}

export interface MealReminderConfig {
  enabled: boolean;
  breakfastTime: string;
  lunchTime: string;
  snackTime: string;
  dinnerTime: string;
  waterIntervalMinutes: number;
  lastWaterPingAt?: number;
  sentSlotsToday: string[];
}
