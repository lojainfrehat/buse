import { useState } from "react";
import {
  AlertTriangle,
  Apple,
  Bell,
  BellRing,
  Check,
  CheckSquare,
  Copy,
  Droplets,
  Flame,
  HeartPulse,
  Loader2,
  ShieldCheck,
  ShoppingBasket,
  Square,
  Utensils,
} from "lucide-react";
import type {
  ActivityLevel,
  AppLang,
  GroceryCategory,
  MealReminderConfig,
  MemoryItem,
  NutritionGoal,
  NutritionPlanResult,
  NutritionProfile,
} from "../../types";
import { postGemini } from "../../utils/api";
import { t } from "../../utils/i18n";

interface NutritionWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  profile: NutritionProfile;
  onSaveProfile: (profile: NutritionProfile) => void;
  plan: NutritionPlanResult | null;
  onSavePlan: (plan: NutritionPlanResult | null) => void;
  reminders: MealReminderConfig;
  onSaveReminders: (cfg: MealReminderConfig) => void;
  onTriggerReminderNow: (kind: "meal" | "water", label?: string) => void;
  onAwardXp: (amount: number, reason: string) => void;
}

const GROCERY_CATEGORY_LABELS: Record<GroceryCategory, { ar: string; en: string }> = {
  vegetables_fruits: { ar: "خضار وفواكه طازجة", en: "Vegetables & Fruits" },
  proteins: { ar: "مصادر البروتين", en: "Proteins" },
  grains_dairy: { ar: "حبوب وألبان", en: "Grains & Dairy" },
  spices_oils: { ar: "توابل وزيوت صحية", en: "Spices & Healthy Oils" },
};

export function NutritionWorkspace({
  lang,
  memories,
  profile,
  onSaveProfile,
  plan,
  onSavePlan,
  reminders,
  onSaveReminders,
  onTriggerReminderNow,
  onAwardXp,
}: NutritionWorkspaceProps) {
  const [subTab, setSubTab] = useState<"plan" | "grocery" | "reminders">("plan");
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  const isUnder18Restricted =
    Number(profile.age) < 18 &&
    (profile.goal === "healthy_loss" ||
      profile.goal === "muscle_gain" ||
      Number(profile.targetWeightKg) !== Number(profile.currentWeightKg));

  const minSafeFloor = profile.biologicalSex === "male" ? 1500 : 1200;

  function updateProfile(patch: Partial<NutritionProfile>) {
    onSaveProfile({ ...profile, ...patch });
  }

  async function handleGeneratePlan() {
    if (loading) return;
    setErrorMsg(null);

    if (isUnder18Restricted) {
      setErrorMsg(
        t(
          lang,
          "قاعدة الأمان الصحي: خطط إنقاص أو زيادة الوزن مخصصة للبالغين بعمر 18 سنة فأكثر فقط. يرجى مراجعة طبيب أو أخصائي تغذية مرخص.",
          "Safety Rule: Weight-loss or weight-gain plans are strictly restricted to adults aged 18+. Please consult a licensed physician or dietitian."
        )
      );
      return;
    }

    setLoading(true);
    try {
      const res = await postGemini<{
        dailyCalories: number;
        proteinTargetG: number;
        carbsTargetG: number;
        fatsTargetG: number;
        hydrationLiters: number;
        safetySummary: string;
        estimatedWeeklyBudget: string;
        days: NutritionPlanResult["days"];
        groceryList: Array<{
          name: string;
          quantity: string;
          category: GroceryCategory;
        }>;
      }>("/api/gemini/nutrition-plan", {
        profile,
        allergiesAndAvoid: profile.allergiesAndAvoid,
        lang,
        memories,
      });

      const fullPlan: NutritionPlanResult = {
        id: `nutr-${Date.now()}`,
        dailyCalories: res.dailyCalories,
        proteinTargetG: res.proteinTargetG,
        carbsTargetG: res.carbsTargetG,
        fatsTargetG: res.fatsTargetG,
        hydrationLiters: res.hydrationLiters,
        safetySummary: res.safetySummary,
        estimatedWeeklyBudget: res.estimatedWeeklyBudget,
        days: res.days,
        groceryList: res.groceryList.map((g, idx) => ({
          ...g,
          id: `groc-${Date.now()}-${idx}`,
          checked: false,
        })),
        createdAt: new Date().toLocaleDateString(lang === "en" ? "en-US" : "ar-EG"),
      };

      onSavePlan(fullPlan);
      setSelectedDayIdx(0);
      setSubTab("plan");
      onAwardXp(35, t(lang, "إنشاء خطة تغذية ذكية", "Generated Smart Nutrition Plan"));
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function toggleGroceryItem(id: string) {
    if (!plan) return;
    const updated: NutritionPlanResult = {
      ...plan,
      groceryList: plan.groceryList.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    };
    onSavePlan(updated);
  }

  function handleCopyForWhatsapp() {
    if (!plan) return;
    const categories: GroceryCategory[] = [
      "vegetables_fruits",
      "proteins",
      "grains_dairy",
      "spices_oils",
    ];
    const header =
      lang === "en"
        ? `🛒 *Buse AI Weekly Smart Grocery List*\nEstimated Budget: ${plan.estimatedWeeklyBudget}\n\n`
        : `🛒 *قائمة مشتريات خطتي الصحية — Buse AI*\nالميزانية الأسبوعية التقديرية: ${plan.estimatedWeeklyBudget}\n\n`;

    const sections = categories
      .map((cat) => {
        const items = plan.groceryList.filter((i) => i.category === cat);
        if (items.length === 0) return "";
        const catTitle = lang === "en" ? GROCERY_CATEGORY_LABELS[cat].en : GROCERY_CATEGORY_LABELS[cat].ar;
        const lines = items
          .map((i) => `${i.checked ? "✅" : "▫️"} ${i.name} — ${i.quantity}`)
          .join("\n");
        return `*${catTitle}:*\n${lines}`;
      })
      .filter(Boolean)
      .join("\n\n");

    navigator.clipboard?.writeText(`${header}${sections}`);
    setCopiedWhatsapp(true);
    setTimeout(() => setCopiedWhatsapp(false), 1800);
  }

  async function handleToggleReminders() {
    const nextEnabled = !reminders.enabled;
    if (
      nextEnabled &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Fallback smoothly to in-app toast + Feed 24/7
      }
    }
    onSaveReminders({
      ...reminders,
      enabled: nextEnabled,
      lastWaterPingAt: nextEnabled ? Date.now() : reminders.lastWaterPingAt,
    });
    if (nextEnabled) {
      onAwardXp(15, t(lang, "تفعيل تذكيرات الوجبات والماء", "Enabled Meal & Hydration Reminders"));
    }
  }

  const activeDay = plan?.days[selectedDayIdx] || plan?.days[0] || null;
  const checkedGroceryCount = plan?.groceryList.filter((i) => i.checked).length || 0;

  return (
    <div className="space-y-6">
      {/* Medical Safety Disclaimer Banner */}
      <div className="rounded-2xl border border-[#09090B] bg-[#F4F4F5] px-5 py-4 flex items-start gap-3 text-xs text-[#09090B]">
        <HeartPulse className="w-5 h-5 text-[#09090B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-[#09090B]">
            {t(
              lang,
              "تنبيه صحي وإرشادي مهم (Safety & Medical Disclaimer)",
              "Health & Medical Safety Disclaimer"
            )}
          </p>
          <p className="text-[#52525B] leading-relaxed">
            {t(
              lang,
              `يقدم مخطط التغذية في Buse AI إرشادات عامة لنمط الحياة الصحي فقط ولا يُغني عن استشارة طبيب أو أخصائي تغذية مرخص. تُطبّق حدود سعرات آمنة تلقائياً (الحد الأدنى ${minSafeFloor} سعرة يومياً) ويلزم عمر 18+ لخطط تعديل الوزن.`,
              `Buse AI provides general wellness meal guidance only and is not a substitute for a licensed physician or dietitian. Safe minimum calorie floors (${minSafeFloor} kcal/day) and 18+ age validation are strictly enforced.`
            )}
          </p>
        </div>
      </div>

      {/* 1. User Profile & Safety Guardrails Form */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Apple className="w-5 h-5 text-[#09090B] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#09090B]">
              {t(lang, "ملف القياسات والهدف الصحي", "Health Measurements & Goal Profile")}
            </h2>
          </div>
          <span className="text-xs text-[#52525B]">
            {t(lang, "ضوابط سعرات آمنة مفعّلة", "Safe Calorie Guardrails Active")}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "الوزن الحالي (كجم)", "Current Weight (kg)")}
            </label>
            <input
              type="number"
              min={35}
              max={250}
              value={profile.currentWeightKg}
              onChange={(e) => updateProfile({ currentWeightKg: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "الوزن المستهدف (كجم)", "Target Weight (kg)")}
            </label>
            <input
              type="number"
              min={35}
              max={250}
              value={profile.targetWeightKg}
              onChange={(e) => updateProfile({ targetWeightKg: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "الطول (سم)", "Height (cm)")}
            </label>
            <input
              type="number"
              min={120}
              max={235}
              value={profile.heightCm}
              onChange={(e) => updateProfile({ heightCm: Number(e.target.value) })}
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:outline-none focus:border-[#09090B]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "العمر (18+)", "Age (18+)")}
            </label>
            <input
              type="number"
              min={10}
              max={105}
              value={profile.age}
              onChange={(e) => updateProfile({ age: Number(e.target.value) })}
              className={`w-full rounded-xl bg-[#F8FAFC] border px-3 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:outline-none ${
                isUnder18Restricted
                  ? "border-[#09090B] ring-1 ring-[#09090B]"
                  : "border-[#E4E4E7] focus:border-[#09090B]"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "الفئة الحسابية", "Metabolic Profile")}
            </label>
            <select
              value={profile.biologicalSex}
              onChange={(e) =>
                updateProfile({ biologicalSex: e.target.value as "female" | "male" })
              }
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
            >
              <option value="female">{t(lang, "أنثى (حد أدنى 1200 سعرة)", "Female (1200 kcal floor)")}</option>
              <option value="male">{t(lang, "ذكر (حد أدنى 1500 سعرة)", "Male (1500 kcal floor)")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "عملة الميزانية", "Budget Currency")}
            </label>
            <select
              value={profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value })}
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
            >
              <option value="SAR">{t(lang, "SAR · ريال سعودي", "SAR · Saudi Riyal")}</option>
              <option value="JOD">{t(lang, "JOD · دينار أردني", "JOD · Jordanian Dinar")}</option>
              <option value="AED">{t(lang, "AED · درهم إماراتي", "AED · UAE Dirham")}</option>
              <option value="EGP">{t(lang, "EGP · جنيه مصري", "EGP · Egyptian Pound")}</option>
              <option value="USD">{t(lang, "USD · US Dollar", "USD · US Dollar")}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "مستوى النشاط اليومي", "Activity Level")}
            </label>
            <select
              value={profile.activityLevel}
              onChange={(e) =>
                updateProfile({ activityLevel: e.target.value as ActivityLevel })
              }
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2.5 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
            >
              <option value="sedentary">{t(lang, "مكتبي / حركة خفيفة جداً", "Sedentary (Desk work)")}</option>
              <option value="light">{t(lang, "نشاط خفيف (1-2 تمرين/أسبوع)", "Light (1-2 workouts/wk)")}</option>
              <option value="moderate">{t(lang, "متوسط (3-4 تمارين/أسبوع)", "Moderate (3-4 workouts/wk)")}</option>
              <option value="active">{t(lang, "عالي (5+ تمارين/أسبوع)", "Active (5+ workouts/wk)")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "الهدف الرئيسي", "Primary Goal")}
            </label>
            <select
              value={profile.goal}
              onChange={(e) =>
                updateProfile({ goal: e.target.value as NutritionGoal })
              }
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2.5 text-sm text-[#09090B] focus:outline-none focus:border-[#09090B]"
            >
              <option value="healthy_loss">{t(lang, "خسارة وزن صحية وتدريجية", "Healthy Weight Loss")}</option>
              <option value="muscle_gain">{t(lang, "بناء عضلات وزيادة صحية", "Muscle Gain")}</option>
              <option value="energy_wellness">{t(lang, "تحسين النشاط والصحة اليومية", "Energy & General Wellness")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1.5">
              {t(lang, "أطعمة ممنوعة أو حساسيات", "Foods to Avoid / Allergies")}
            </label>
            <input
              type="text"
              value={profile.allergiesAndAvoid}
              onChange={(e) => updateProfile({ allergiesAndAvoid: e.target.value })}
              placeholder={t(
                lang,
                "مثال: حساسية المكسرات، اللاكتوز، عدم تفضيل السمك...",
                "e.g. peanuts, lactose, shellfish..."
              )}
              className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
            />
          </div>
        </div>

        {isUnder18Restricted && (
          <div className="rounded-xl border border-[#09090B] bg-[#F4F4F5] px-4 py-3 text-xs text-[#09090B] flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#09090B] shrink-0" />
            <span>
              {t(
                lang,
                "تنبيه الأمان: لا يُسمح بإنشاء خطط خسارة أو زيادة وزن لمن هم دون 18 عاماً. استشر طبيباً أو اختر هدف تحسين الصحة العامة بعمر بالغ.",
                "Safety Block: Weight-loss or weight-gain plans cannot be generated for users under 18. Please consult a doctor."
              )}
            </span>
          </div>
        )}

        {errorMsg && !isUnder18Restricted && (
          <div className="rounded-xl border border-[#09090B] bg-[#F4F4F5] px-4 py-3 text-xs text-[#09090B] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#09090B] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#52525B]">
            <ShieldCheck className="w-4 h-4 text-[#09090B] shrink-0" />
            <span>
              {t(
                lang,
                "أطباق عربية وشرق أوسطية عملية + استخراج تلقائي لقائمة السوبرماركت",
                "Middle-East/local-friendly meals + automated grocery checklist"
              )}
            </span>
          </div>

          <button
            type="button"
            disabled={loading || isUnder18Restricted}
            onClick={handleGeneratePlan}
            className="px-5 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t(lang, "جاري إعداد الجدول الأسبوعي...", "Building Weekly Plan...")}</span>
              </>
            ) : (
              <>
                <Utensils className="w-4 h-4" />
                <span>{t(lang, "توليد خطة التغذية والمشتريات", "Generate Meal Plan & Groceries")}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Workspace Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F4F4F5] border border-[#E4E4E7] rounded-xl w-fit">
        {(
          [
            { id: "plan", ar: "جدول الوجبات الأسبوعي", en: "Weekly Meal Plan", icon: Utensils },
            {
              id: "grocery",
              ar: `قائمة المشتريات (${plan ? plan.groceryList.length : 0})`,
              en: `Smart Grocery (${plan ? plan.groceryList.length : 0})`,
              icon: ShoppingBasket,
            },
            {
              id: "reminders",
              ar: "تذكيرات الوجبات والماء",
              en: "Meal & Hydration Reminders",
              icon: BellRing,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                subTab === tab.id
                  ? "bg-[#09090B] text-white"
                  : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{lang === "en" ? tab.en : tab.ar}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Weekly Meal Plan Tab */}
      {subTab === "plan" && (
        <>
          {plan ? (
            <section className="space-y-6">
              {/* Macro Summary Row */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="rounded-2xl bg-white border border-[#E4E4E7] p-5">
                  <div className="text-xs text-[#52525B] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#09090B]" />
                    <span>{t(lang, "السعرات اليومية", "Daily Calories")}</span>
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#09090B]">
                    {plan.dailyCalories} <span className="text-xs font-normal text-[#52525B]">kcal</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E4E4E7] p-5">
                  <div className="text-xs text-[#52525B]">{t(lang, "البروتين", "Protein")}</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#09090B]">
                    {plan.proteinTargetG}g
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E4E4E7] p-5">
                  <div className="text-xs text-[#52525B]">{t(lang, "الكربوهيدرات", "Carbs")}</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#09090B]">
                    {plan.carbsTargetG}g
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E4E4E7] p-5">
                  <div className="text-xs text-[#52525B]">{t(lang, "الدهون الصحية", "Healthy Fats")}</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#09090B]">
                    {plan.fatsTargetG}g
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E4E4E7] p-5 col-span-2 sm:col-span-1">
                  <div className="text-xs text-[#52525B] flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#09090B]" />
                    <span>{t(lang, "الماء يومياً", "Daily Water")}</span>
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#09090B]">
                    {plan.hydrationLiters}L
                  </div>
                </div>
              </div>

              {/* Day Selector */}
              <div className="flex flex-wrap items-center gap-2">
                {plan.days.map((d, idx) => (
                  <button
                    key={d.dayIndex}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectedDayIdx === idx
                        ? "bg-[#09090B] border-[#09090B] text-white"
                        : "bg-white border-[#E4E4E7] text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                    }`}
                  >
                    {lang === "en" ? d.dayNameEn : d.dayNameAr}
                  </button>
                ))}
              </div>

              {/* Selected Day Meals */}
              {activeDay && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeDay.meals.map((meal, idx) => (
                    <div
                      key={`${activeDay.dayIndex}-${meal.mealType}-${idx}`}
                      className="rounded-2xl bg-white border border-[#E4E4E7] p-6 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-xs font-semibold text-[#52525B]">
                            {lang === "en" ? meal.mealLabelEn : meal.mealLabelAr}
                          </span>
                          <h3 className="text-base font-bold text-[#09090B] mt-0.5">{meal.name}</h3>
                          <p className="text-xs text-[#52525B] mt-0.5">{meal.portion}</p>
                        </div>
                        <div className="text-end font-mono tabular-nums shrink-0">
                          <div className="text-sm font-bold text-[#09090B]">{meal.calories} kcal</div>
                          <div className="text-[11px] text-[#52525B] mt-0.5">
                            P {meal.proteinG}g · C {meal.carbsG}g · F {meal.fatsG}g
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#E4E4E7] text-xs text-[#52525B] leading-relaxed">
                        <span className="font-semibold text-[#09090B]">
                          {t(lang, "نصيحة التحضير:", "Prep tip:")}{" "}
                        </span>
                        {meal.prepTip}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-[#52525B] px-1">{plan.safetySummary}</p>
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed border-[#E4E4E7] bg-[#F8FAFC] p-10 text-center space-y-2">
              <Utensils className="w-8 h-8 text-[#09090B] mx-auto" />
              <p className="text-sm font-semibold text-[#09090B]">
                {t(lang, "لم يتم إنشاء خطة تغذية بعد", "No meal plan generated yet")}
              </p>
              <p className="text-xs text-[#52525B] max-w-md mx-auto">
                {t(
                  lang,
                  "اضبط قياساتك وهدفك في الأعلى ثم اضغط على توليد خطة التغذية والمشتريات.",
                  "Fill in your profile above and click Generate Meal Plan & Groceries."
                )}
              </p>
            </section>
          )}
        </>
      )}

      {/* 3. Smart Grocery Checklist Tab */}
      {subTab === "grocery" && (
        <section className="bg-white border border-[#E4E4E7] rounded-2xl p-6 space-y-6">
          {plan ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#09090B]">
                    {t(lang, "قائمة المشتريات الذكية التفاعلية", "Interactive Smart Grocery List")}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    {t(lang, "تم شراء", "Checked")}{" "}
                    <span className="font-mono tabular-nums text-[#09090B] font-semibold">
                      {checkedGroceryCount} / {plan.groceryList.length}
                    </span>{" "}
                    · {t(lang, "الميزانية التقديرية الأسبوعية:", "Est. Weekly Budget:")}{" "}
                    <span className="text-[#09090B] font-semibold">{plan.estimatedWeeklyBudget}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyForWhatsapp}
                  className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                >
                  {copiedWhatsapp ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>
                    {copiedWhatsapp
                      ? t(lang, "تم النسخ للواتساب!", "Copied for WhatsApp!")
                      : t(lang, "نسخ القائمة للواتساب", "Copy for WhatsApp")}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  ["vegetables_fruits", "proteins", "grains_dairy", "spices_oils"] as GroceryCategory[]
                ).map((cat) => {
                  const items = plan.groceryList.filter((g) => g.category === cat);
                  return (
                    <div
                      key={cat}
                      className="rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#09090B]">
                        <span>
                          {lang === "en"
                            ? GROCERY_CATEGORY_LABELS[cat].en
                            : GROCERY_CATEGORY_LABELS[cat].ar}
                        </span>
                        <span className="font-mono tabular-nums text-[#52525B]">{items.length}</span>
                      </div>

                      <div className="space-y-1.5">
                        {items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleGroceryItem(item.id)}
                            className={`w-full ${
                              lang === "ar" ? "text-right" : "text-left"
                            } flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                              item.checked
                                ? "bg-[#F4F4F5] border-[#E4E4E7] text-[#52525B] line-through"
                                : "bg-white border-[#E4E4E7] text-[#09090B] hover:bg-zinc-50"
                            }`}
                          >
                            <span className="flex items-center gap-2 text-xs">
                              {item.checked ? (
                                <CheckSquare className="w-4 h-4 text-[#09090B] shrink-0" />
                              ) : (
                                <Square className="w-4 h-4 text-[#52525B] shrink-0" />
                              )}
                              <span>{item.name}</span>
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#52525B] shrink-0">
                              {item.quantity}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-xs text-[#52525B]">
              {t(
                lang,
                "قم بتوليد خطة التغذية أولاً ليتم استخراج قائمة السوبرماركت المصنفة تلقائياً.",
                "Generate a meal plan first to automatically extract your categorized grocery list."
              )}
            </div>
          )}
        </section>
      )}

      {/* 4. Smart Meal & Hydration Reminders Tab */}
      {subTab === "reminders" && (
        <section className="bg-white border border-[#E4E4E7] rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#09090B]">
                {t(lang, "نظام التذكير الذكي بالوجبات وشرب الماء", "Smart Meal & Hydration Reminders")}
              </h3>
              <p className="text-xs text-[#52525B] mt-0.5">
                {t(
                  lang,
                  "يرسل تنبيهات المتصفح وتنبيهات داخل التطبيق ويضيف تذكيرات مجدولة تلقائياً إلى موجز الخلفية 24/7.",
                  "Sends browser notifications, in-app toast alerts, and automatically logs scheduled meal reminders into The Feed 24/7."
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleReminders}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap ${
                reminders.enabled
                  ? "bg-[#09090B] hover:bg-zinc-800 text-white"
                  : "bg-[#F8FAFC] border border-[#E4E4E7] hover:border-[#09090B] text-[#09090B]"
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>
                {reminders.enabled
                  ? t(lang, "التذكيرات الذكية مفعّلة ✓", "Smart Reminders Active ✓")
                  : t(lang, "تفعيل التذكيرات الذكية", "Enable Smart Reminders")}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs text-[#52525B] mb-1.5">
                {t(lang, "وقت الإفطار", "Breakfast Time")}
              </label>
              <input
                type="time"
                value={reminders.breakfastTime}
                onChange={(e) =>
                  onSaveReminders({ ...reminders, breakfastTime: e.target.value })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#52525B] mb-1.5">
                {t(lang, "وقت الغداء", "Lunch Time")}
              </label>
              <input
                type="time"
                value={reminders.lunchTime}
                onChange={(e) =>
                  onSaveReminders({ ...reminders, lunchTime: e.target.value })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#52525B] mb-1.5">
                {t(lang, "وقت السناك الصحي", "Healthy Snack")}
              </label>
              <input
                type="time"
                value={reminders.snackTime}
                onChange={(e) =>
                  onSaveReminders({ ...reminders, snackTime: e.target.value })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#52525B] mb-1.5">
                {t(lang, "وقت العشاء", "Dinner Time")}
              </label>
              <input
                type="time"
                value={reminders.dinnerTime}
                onChange={(e) =>
                  onSaveReminders({ ...reminders, dinnerTime: e.target.value })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm font-mono tabular-nums text-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#52525B] mb-1.5">
                {t(lang, "تكرار تذكير الماء", "Hydration Interval")}
              </label>
              <select
                value={reminders.waterIntervalMinutes}
                onChange={(e) =>
                  onSaveReminders({
                    ...reminders,
                    waterIntervalMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B]"
              >
                <option value={45}>{t(lang, "كل 45 دقيقة", "Every 45 min")}</option>
                <option value={60}>{t(lang, "كل ساعة", "Every 60 min")}</option>
                <option value={90}>{t(lang, "كل 90 دقيقة", "Every 90 min")}</option>
                <option value={120}>{t(lang, "كل ساعتين", "Every 2 hours")}</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#52525B]">
              {t(
                lang,
                "يمكنك تجربة إشعار فوري الآن للتأكد من وصوله للموجز وإشعارات المتصفح:",
                "Test an instant reminder now to see it appear as a notification and inside The Feed 24/7:"
              )}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onTriggerReminderNow(
                    "meal",
                    t(lang, "وجبة الغداء الصحية", "Healthy Lunch")
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] hover:border-[#09090B] hover:bg-zinc-100 text-xs font-semibold text-[#09090B] flex items-center gap-1.5 whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{t(lang, "تذكير وجبة تجريبي", "Test Meal Reminder")}</span>
              </button>

              <button
                type="button"
                onClick={() => onTriggerReminderNow("water")}
                className="px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7] hover:border-[#09090B] hover:bg-zinc-100 text-xs font-semibold text-[#09090B] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>{t(lang, "تذكير ماء تجريبي", "Test Water Reminder")}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
