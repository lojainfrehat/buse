import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Heart,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Shirt,
  Sparkles,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import type {
  AppLang,
  BodyProfile,
  ClosetCategory,
  ClosetItem,
  MatchedOutfit,
  MemoryItem,
  SavedOutfit,
} from "../../types";
import { postGemini } from "../../utils/api";
import { localizeBodyProfile, localizeClosetItem, t } from "../../utils/i18n";
import { resizeImageToDataUrl } from "../../utils/imageResize";

const SKIN_TONES = [
  { hex: "#f5d0b5", labelAr: "فاتح دافئ", labelEn: "Fair Warm" },
  { hex: "#e5b899", labelAr: "متوسط فاتح", labelEn: "Light Medium" },
  { hex: "#d4a373", labelAr: "حنطي دافئ", labelEn: "Golden Olive" },
  { hex: "#b07d56", labelAr: "برونزي", labelEn: "Tan Bronze" },
  { hex: "#7f5539", labelAr: "أسمر غني", labelEn: "Rich Deep" },
];

const CATEGORY_META: Record<ClosetCategory, { ar: string; en: string }> = {
  top: { ar: "قطع علوية", en: "Tops" },
  bottom: { ar: "بناطيل وتنانير", en: "Bottoms" },
  outerwear: { ar: "جاكيتات ومعاطف", en: "Outerwear" },
  shoes: { ar: "أحذية", en: "Shoes" },
  accessory: { ar: "إكسسوارات", en: "Accessories" },
};

interface VirtualClosetWorkspaceProps {
  lang: AppLang;
  memories: MemoryItem[];
  closetItems: ClosetItem[];
  onSaveCloset: (items: ClosetItem[]) => void;
  bodyProfile: BodyProfile;
  onSaveBodyProfile: (profile: BodyProfile) => void;
  savedOutfits: SavedOutfit[];
  onSaveOutfits: (outfits: SavedOutfit[]) => void;
  onAwardXp: (amount: number, reason: string) => void;
  hasConsented: boolean;
  onRequestConsent: () => void;
}

export function VirtualClosetWorkspace({
  lang,
  memories,
  closetItems,
  onSaveCloset,
  bodyProfile,
  onSaveBodyProfile,
  savedOutfits,
  onSaveOutfits,
  onAwardXp,
  hasConsented,
  onRequestConsent,
}: VirtualClosetWorkspaceProps) {
  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const clothInputRef = useRef<HTMLInputElement | null>(null);

  const [closetFilter, setClosetFilter] = useState<"all" | ClosetCategory>("all");
  const [uploadingClothes, setUploadingClothes] = useState(false);
  const [uploadingFace, setUploadingFace] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [moderationWarning, setModerationWarning] = useState<string | null>(null);

  // Quick manual add
  const [quickName, setQuickName] = useState("");
  const [quickCategory, setQuickCategory] = useState<ClosetCategory>("top");
  const [quickColorHex, setQuickColorHex] = useState("#334155");
  const [quickColorName, setQuickColorName] = useState(() =>
    t(lang, "رمادي داكن", "Dark Slate")
  );

  // Pinterest Stylist
  const [occasion, setOccasion] = useState("طلعة كاجوال");
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [moodboard, setMoodboard] = useState<{
    moodboardTitle: string;
    aestheticKeywords: string[];
    outfits: MatchedOutfit[];
  } | null>(null);

  // Active Try-On Slots on Mannequin
  const [activeTopId, setActiveTopId] = useState<string | null>(
    () => closetItems.find((c) => c.category === "top")?.id || null
  );
  const [activeBottomId, setActiveBottomId] = useState<string | null>(
    () => closetItems.find((c) => c.category === "bottom")?.id || null
  );
  const [activeOuterwearId, setActiveOuterwearId] = useState<string | null>(
    () => closetItems.find((c) => c.category === "outerwear")?.id || null
  );
  const [activeShoesId, setActiveShoesId] = useState<string | null>(
    () => closetItems.find((c) => c.category === "shoes")?.id || null
  );
  const [activeAccessoryId, setActiveAccessoryId] = useState<string | null>(
    () => closetItems.find((c) => c.category === "accessory")?.id || null
  );
  const [activeLookTitle, setActiveLookTitle] = useState<string>(
    t(lang, "تنسيقي الحالي", "Current Try-On Look")
  );
  const [sharedFeedback, setSharedFeedback] = useState(false);

  const displayBodyProfile = localizeBodyProfile(bodyProfile, lang);

  const getItem = (id: string | null | undefined) => {
    if (!id) return null;
    const found = closetItems.find((c) => c.id === id);
    return found ? localizeClosetItem(found, lang) : null;
  };

  const currentTop = getItem(activeTopId);
  const currentBottom = getItem(activeBottomId);
  const currentOuterwear = getItem(activeOuterwearId);
  const currentShoes = getItem(activeShoesId);
  const currentAccessory = getItem(activeAccessoryId);

  async function handleFaceUpload(file: File | undefined) {
    if (!file) return;
    if (!hasConsented) {
      onRequestConsent();
      return;
    }
    setModerationWarning(null);
    setUploadingFace(true);
    try {
      const resized = await resizeImageToDataUrl(file, 260, 0.82);
      await postGemini<{ safe: boolean }>("/api/gemini/moderate-image", {
        base64Data: resized.base64,
        mimeType: resized.mimeType,
      });
      onSaveBodyProfile({ ...bodyProfile, facePhotoUrl: resized.dataUrl });
    } catch (err) {
      setModerationWarning(
        (err as Error).message ||
          t(
            lang,
            "عذراً، هذا المحتوى أو الصورة يخالف سياسات الخصوصية والآداب العامة في منصة Buse AI.",
            "Sorry, this content or image violates Buse AI's privacy and community decency policies."
          )
      );
    } finally {
      setUploadingFace(false);
      if (faceInputRef.current) faceInputRef.current.value = "";
    }
  }

  async function handleClothesUpload(files: FileList | null) {
    if (!files || files.length === 0 || uploadingClothes) return;
    if (!hasConsented) {
      onRequestConsent();
      return;
    }
    setModerationWarning(null);
    setUploadingClothes(true);
    setUploadStatus(null);

    const added: ClosetItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus(
        t(
          lang,
          `جاري فحص وتحليل القطعة ${i + 1} من ${files.length} عبر فلتر الأمان وBuse AI Vision...`,
          `Moderating & analyzing garment ${i + 1} of ${files.length}...`
        )
      );
      try {
        const resized = await resizeImageToDataUrl(file, 480, 0.78);
        const analyzed = await postGemini<{
          name: string;
          category: ClosetCategory;
          colorName: string;
          colorHex: string;
          fabric: string;
          season: string;
          styleTags: string[];
        }>("/api/gemini/analyze-garment", {
          base64Data: resized.base64,
          mimeType: resized.mimeType,
          fileName: file.name,
        });

        added.push({
          id: `cl-${Date.now()}-${i}`,
          ...analyzed,
          imageDataUrl: resized.dataUrl,
          createdAt: t(lang, "اليوم", "Today"),
        });
      } catch (err) {
        setModerationWarning((err as Error).message);
      }
    }

    if (added.length > 0) {
      onSaveCloset([...added, ...closetItems]);
      onAwardXp(25 * added.length, t(lang, "رفع وتحليل قطع خزانة", "Uploaded closet items"));
      setUploadStatus(
        t(lang, `تمت إضافة ${added.length} قطعة إلى خزانتك بنجاح.`, `Added ${added.length} piece(s) to your closet.`)
      );
    } else {
      setUploadStatus(null);
    }
    setUploadingClothes(false);
    if (clothInputRef.current) clothInputRef.current.value = "";
  }

  function handleQuickAddItem() {
    if (!quickName.trim()) return;
    const item: ClosetItem = {
      id: `cl-${Date.now()}`,
      name: quickName.trim(),
      category: quickCategory,
      colorName: quickColorName.trim() || t(lang, "مخصص", "Custom"),
      colorHex: quickColorHex,
      fabric: t(lang, "قطن", "Cotton"),
      season: t(lang, "كل المواسم", "All Seasons"),
      styleTags: [t(lang, "مخصص", "Custom")],
      createdAt: t(lang, "اليوم", "Today"),
    };
    onSaveCloset([item, ...closetItems]);
    setQuickName("");
    onAwardXp(10, t(lang, "إضافة قطعة للخزانة", "Added closet item"));
  }

  async function handleMatchOutfits(pinterestMode: boolean) {
    if (closetItems.length === 0 || matchingLoading) return;
    setMatchError(null);
    setMatchingLoading(true);
    try {
      const res = await postGemini<{
        moodboardTitle: string;
        aestheticKeywords: string[];
        outfits: MatchedOutfit[];
      }>("/api/gemini/match-outfit", {
        closetItems: closetItems.map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          colorName: c.colorName,
          colorHex: c.colorHex,
          fabric: c.fabric,
          season: c.season,
        })),
        occasion,
        pinterestMode,
        bodyProfile: {
          build: bodyProfile.build,
          height: bodyProfile.height,
          styleVibe: bodyProfile.styleVibe,
          skinToneLabel: bodyProfile.skinToneLabel,
        },
        memories,
      });
      setMoodboard(res);
      if (res.outfits[0]) {
        applyOutfitToMannequin(res.outfits[0]);
      }
      onAwardXp(35, t(lang, "تنسيق إطلالات Pinterest", "Styled Pinterest outfits"));
    } catch (err) {
      setMatchError((err as Error).message);
    } finally {
      setMatchingLoading(false);
    }
  }

  function applyOutfitToMannequin(outfit: MatchedOutfit) {
    setActiveTopId(outfit.topId || null);
    setActiveBottomId(outfit.bottomId || null);
    setActiveOuterwearId(outfit.outerwearId || null);
    setActiveShoesId(outfit.shoesId || null);
    setActiveAccessoryId(outfit.accessoryId || null);
    setActiveLookTitle(outfit.lookTitle);
  }

  function cycleCategorySlot(cat: ClosetCategory) {
    const pool = closetItems.filter((c) => c.category === cat);
    if (pool.length === 0) return;

    const currentMap: Record<ClosetCategory, string | null> = {
      top: activeTopId,
      bottom: activeBottomId,
      outerwear: activeOuterwearId,
      shoes: activeShoesId,
      accessory: activeAccessoryId,
    };
    const currId = currentMap[cat];
    const idx = pool.findIndex((p) => p.id === currId);
    const nextItem = pool[(idx + 1) % pool.length];

    if (cat === "top") setActiveTopId(nextItem.id);
    else if (cat === "bottom") setActiveBottomId(nextItem.id);
    else if (cat === "outerwear") setActiveOuterwearId(currId ? (idx + 1 >= pool.length ? null : nextItem.id) : pool[0].id);
    else if (cat === "shoes") setActiveShoesId(nextItem.id);
    else setActiveAccessoryId(currId ? (idx + 1 >= pool.length ? null : nextItem.id) : pool[0].id);
  }

  function handleSaveCurrentOutfit() {
    const saved: SavedOutfit = {
      id: `look-${Date.now()}`,
      lookTitle: activeLookTitle,
      aestheticTag: bodyProfile.styleVibe,
      topId: activeTopId,
      bottomId: activeBottomId,
      outerwearId: activeOuterwearId,
      shoesId: activeShoesId,
      accessoryId: activeAccessoryId,
      note: [
        currentTop?.name,
        currentOuterwear?.name,
        currentBottom?.name,
        currentShoes?.name,
        currentAccessory?.name,
      ]
        .filter(Boolean)
        .join(" + "),
      savedAt: new Date().toLocaleDateString(lang === "en" ? "en-US" : "ar-EG"),
    };
    onSaveOutfits([saved, ...savedOutfits]);
    onAwardXp(15, t(lang, "حفظ إطلالة مفضلة", "Saved favorite outfit"));
  }

  function handleShareLookCard() {
    const summary = `✨ ${activeLookTitle} (${bodyProfile.styleVibe})
• Top: ${currentTop?.name || "—"}
• Outerwear: ${currentOuterwear?.name || "—"}
• Bottom: ${currentBottom?.name || "—"}
• Shoes: ${currentShoes?.name || "—"}
• Accessory: ${currentAccessory?.name || "—"}
Styled by Buse AI Virtual Closet`;
    navigator.clipboard?.writeText(summary);
    setSharedFeedback(true);
    setTimeout(() => setSharedFeedback(false), 1800);
  }

  const visibleCloset =
    closetFilter === "all"
      ? closetItems
      : closetItems.filter((c) => c.category === closetFilter);

  // Subtle 2.5D mannequin body width scale based on profile
  const torsoWidthScale =
    bodyProfile.build === "نحيف"
      ? 0.9
      : bodyProfile.build === "ممتلئ"
        ? 1.12
        : bodyProfile.build === "عريض المنكبين"
          ? 1.08
          : 1;
  const heightScale =
    bodyProfile.height === "قصير" ? 0.94 : bodyProfile.height === "طويل" ? 1.05 : 1;

  return (
    <div className="space-y-8">
      {/* Privacy & Moderation Warning Banner */}
      {moderationWarning && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-[#09090B] bg-[#F4F4F5] text-[#09090B] flex items-start justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#09090B] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-[#09090B]">
                {t(lang, "تنبيه سياسة الخصوصية والآداب العامة", "Content Safety & Decency Alert")}
              </div>
              <p className="text-[#52525B]">{moderationWarning}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModerationWarning(null)}
            className="text-[#09090B] hover:text-[#52525B] text-xs font-medium shrink-0"
          >
            {t(lang, "إغلاق", "Dismiss")}
          </button>
        </div>
      )}

      {/* Privacy Reassurance Strip */}
      <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#52525B]">
          <ShieldCheck className="w-4 h-4 text-[#09090B] shrink-0" />
          <span>
            {t(
              lang,
              "صورك محمية وتعالج بخصوصية تامة داخل متصفحك مع فلترة تلقائية للمحتوى والآداب العامة.",
              "Your photos stay private in your browser session and are protected by our automatic AI Safety & Modesty Filter."
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={onRequestConsent}
          className="text-[#09090B] hover:text-[#52525B] font-medium underline underline-offset-4 whitespace-nowrap shrink-0"
        >
          {t(lang, "سياسة الخصوصية ومسح البيانات", "Privacy & Wipe Data")}
        </button>
      </div>

      {/* Top Split: 1. Personal Avatar & Body Profile + 4. Interactive Mannequin Try-On */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Part 1: Personal Avatar & Body Profile */}
        <section className="xl:col-span-5 rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "1. إعداد المجسم الشخصي (Avatar & Body Profile)", "1. Personal Avatar & Body Profile")}
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                {t(
                  lang,
                  "ارفع صورتك الشخصية واختر لون البشرة وتفاصيل القوام لتخصيص المجسم.",
                  "Upload your face photo and customize skin tone, build, height, and style vibe."
                )}
              </p>
            </div>
          </div>

          {/* Face Photo Upload */}
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
            <div className="w-16 h-16 rounded-full border-2 border-[#09090B] bg-white overflow-hidden flex items-center justify-center shrink-0">
              {bodyProfile.facePhotoUrl ? (
                <img
                  src={bodyProfile.facePhotoUrl}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-[#52525B]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="text-xs font-medium text-[#09090B]">
                {t(lang, "صورة الوجه للمجسم", "Mannequin Face Photo")}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!hasConsented) {
                      onRequestConsent();
                      return;
                    }
                    faceInputRef.current?.click();
                  }}
                  disabled={uploadingFace}
                  className="px-3 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  {uploadingFace ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingFace
                      ? t(lang, "جاري فحص الأمان...", "Checking safety...")
                      : t(lang, "رفع صورة شخصية", "Upload Photo")}
                  </span>
                </button>
                {bodyProfile.facePhotoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onSaveBodyProfile({ ...bodyProfile, facePhotoUrl: undefined })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E7] bg-white text-xs text-[#52525B] hover:text-[#09090B] hover:bg-zinc-100"
                  >
                    {t(lang, "إزالة", "Remove")}
                  </button>
                )}
              </div>
              <input
                ref={faceInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFaceUpload(e.target.files?.[0])}
                className="hidden"
              />
            </div>
          </div>

          {/* Skin Tone Swatches */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#09090B]">
              {t(lang, "درجة لون البشرة", "Skin Tone")} ·{" "}
              <span className="text-[#52525B]">{displayBodyProfile.skinToneLabel}</span>
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {SKIN_TONES.map((tone) => (
                <button
                  key={tone.hex}
                  type="button"
                  onClick={() =>
                    onSaveBodyProfile({
                      ...bodyProfile,
                      skinToneHex: tone.hex,
                      skinToneLabel: lang === "en" ? tone.labelEn : tone.labelAr,
                    })
                  }
                  title={lang === "en" ? tone.labelEn : tone.labelAr}
                  className={`w-9 h-9 rounded-full border-2 transition-transform ${
                    bodyProfile.skinToneHex === tone.hex
                      ? "border-[#09090B] ring-2 ring-[#09090B]/20 scale-110"
                      : "border-[#E4E4E7] hover:scale-105"
                  }`}
                  style={{ backgroundColor: tone.hex }}
                />
              ))}
            </div>
          </div>

          {/* Build, Height, Style Vibe */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#52525B] mb-1">
                {t(lang, "بنية الجسم", "Body Build")}
              </label>
              <select
                value={bodyProfile.build}
                onChange={(e) =>
                  onSaveBodyProfile({
                    ...bodyProfile,
                    build: e.target.value as BodyProfile["build"],
                  })
                }
                className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                <option value="نحيف">{t(lang, "نحيف", "Slim")}</option>
                <option value="متناسق">{t(lang, "متناسق", "Athletic / Balanced")}</option>
                <option value="ممتلئ">{t(lang, "ممتلئ", "Curvy / Full")}</option>
                <option value="عريض المنكبين">{t(lang, "عريض المنكبين", "Broad Shoulders")}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#52525B] mb-1">
                {t(lang, "الطول", "Height")}
              </label>
              <select
                value={bodyProfile.height}
                onChange={(e) =>
                  onSaveBodyProfile({
                    ...bodyProfile,
                    height: e.target.value as BodyProfile["height"],
                  })
                }
                className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                <option value="قصير">{t(lang, "قصير", "Petite / Short")}</option>
                <option value="متوسط">{t(lang, "متوسط", "Medium")}</option>
                <option value="طويل">{t(lang, "طويل", "Tall")}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1">
              {t(lang, "الطابع الشخصي للأسلوب (Style Vibe)", "Style Vibe")}
            </label>
            <input
              type="text"
              value={bodyProfile.styleVibe}
              onChange={(e) =>
                onSaveBodyProfile({ ...bodyProfile, styleVibe: e.target.value })
              }
              className="w-full bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
            />
          </div>
        </section>

        {/* Part 4: Interactive Mannequin Try-On Preview */}
        <section className="xl:col-span-7 rounded-2xl border border-[#E4E4E7] bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#09090B]">
                {t(lang, "4. غرفة القياس التفاعلية على المجسم", "4. Interactive Mannequin Try-On")}
              </h2>
              <p className="text-xs text-[#52525B] mt-0.5">{activeLookTitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveCurrentOutfit}
                className="px-3.5 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-xs text-white font-medium flex items-center gap-1.5 transition-colors"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>{t(lang, "حفظ الإطلالة", "Save Look")}</span>
              </button>

              <button
                type="button"
                onClick={handleShareLookCard}
                className="px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] hover:bg-zinc-100 text-xs text-[#09090B] font-medium flex items-center gap-1.5 transition-colors"
              >
                {sharedFeedback ? (
                  <Check className="w-3.5 h-3.5 text-[#09090B]" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {sharedFeedback
                    ? t(lang, "تم نسخ بطاقة الإطلالة", "Look Card Copied!")
                    : t(lang, "مشاركة الإطلالة", "Share Look")}
                </span>
              </button>
            </div>
          </div>

          {/* 2.5D/3D Studio Mannequin + Layered Outfit Cards */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Mannequin SVG Stage */}
            <div className="md:col-span-6 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-4 flex flex-col items-center justify-center relative min-h-[360px]">
              <div
                className="relative flex flex-col items-center transition-transform duration-300"
                style={{ transform: `scaleY(${heightScale})` }}
              >
                {/* Uploaded Face Thumbnail Overlay at Head */}
                {bodyProfile.facePhotoUrl && (
                  <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow-sm mb-[-46px] z-10 mt-1">
                    <img
                      src={bodyProfile.facePhotoUrl}
                      alt="Face preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* 2.5D Layered SVG Mannequin */}
                <svg
                  viewBox="0 0 220 380"
                  className="w-52 h-80"
                  aria-label="Mannequin Try-On"
                >
                  <defs>
                    <radialGradient id="studioFloor" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#09090B" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#F4F4F5" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="bodyShade" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor={bodyProfile.skinToneHex} stopOpacity="0.88" />
                      <stop offset="50%" stopColor={bodyProfile.skinToneHex} stopOpacity="1" />
                      <stop offset="100%" stopColor="#09090B" stopOpacity="0.25" />
                    </linearGradient>
                  </defs>

                  {/* Studio Spotlight Floor */}
                  <ellipse cx="110" cy="362" rx="75" ry="14" fill="url(#studioFloor)" />

                  {/* Head & Neck */}
                  {!bodyProfile.facePhotoUrl && (
                    <circle cx="110" cy="36" r="22" fill="url(#bodyShade)" />
                  )}
                  <rect x="101" y="54" width="18" height="20" rx="6" fill="url(#bodyShade)" />

                  {/* Arms */}
                  <g transform={`translate(${110 - 110 * torsoWidthScale}, 0) scale(${torsoWidthScale}, 1)`}>
                    <path
                      d="M66 78 L42 162 L54 166 L74 96 Z"
                      fill={currentOuterwear?.colorHex || currentTop?.colorHex || "url(#bodyShade)"}
                      opacity="0.92"
                    />
                    <path
                      d="M154 78 L178 162 L166 166 L146 96 Z"
                      fill={currentOuterwear?.colorHex || currentTop?.colorHex || "url(#bodyShade)"}
                      opacity="0.92"
                    />
                    {/* Hands */}
                    <circle cx="46" cy="170" r="7" fill={bodyProfile.skinToneHex} />
                    <circle cx="174" cy="170" r="7" fill={bodyProfile.skinToneHex} />

                    {/* Legs */}
                    <rect
                      x="78"
                      y="174"
                      width="26"
                      height="154"
                      rx="10"
                      fill={currentBottom?.colorHex || "#3F3F46"}
                    />
                    <rect
                      x="116"
                      y="174"
                      width="26"
                      height="154"
                      rx="10"
                      fill={currentBottom?.colorHex || "#3F3F46"}
                    />
                    {/* Subtle 3D Leg Highlight */}
                    <rect x="82" y="178" width="5" height="142" rx="3" fill="#ffffff" opacity="0.12" />
                    <rect x="120" y="178" width="5" height="142" rx="3" fill="#ffffff" opacity="0.12" />

                    {/* Shoes */}
                    <path
                      d="M72 326 H106 L108 352 Q90 358 70 350 Z"
                      fill={currentShoes?.colorHex || "#09090B"}
                    />
                    <path
                      d="M114 326 H148 L150 350 Q130 358 112 352 Z"
                      fill={currentShoes?.colorHex || "#09090B"}
                    />

                    {/* Top Garment */}
                    <path
                      d="M66 74 Q110 66 154 74 L146 180 Q110 186 74 180 Z"
                      fill={currentTop?.colorHex || "#27272A"}
                    />
                    <path
                      d="M95 72 Q110 88 125 72"
                      fill="none"
                      stroke="#09090B"
                      strokeOpacity="0.25"
                      strokeWidth="3"
                    />

                    {/* Outerwear Layer (Jacket/Blazer) */}
                    {currentOuterwear && (
                      <g>
                        <path
                          d="M63 73 L96 73 L98 186 L68 184 Z"
                          fill={currentOuterwear.colorHex}
                          stroke="#ffffff"
                          strokeOpacity="0.2"
                        />
                        <path
                          d="M157 73 L124 73 L122 186 L152 184 Z"
                          fill={currentOuterwear.colorHex}
                          stroke="#ffffff"
                          strokeOpacity="0.2"
                        />
                      </g>
                    )}

                    {/* Accessory Accent (Necklace / Bag / Watch) */}
                    {currentAccessory && (
                      <g>
                        <circle
                          cx="110"
                          cy="88"
                          r="4"
                          fill={currentAccessory.colorHex}
                          stroke="#ffffff"
                          strokeWidth="1"
                        />
                        <rect
                          x="164"
                          y="168"
                          width="20"
                          height="24"
                          rx="4"
                          fill={currentAccessory.colorHex}
                          stroke="#ffffff"
                          strokeOpacity="0.3"
                        />
                      </g>
                    )}
                  </g>
                </svg>
              </div>
            </div>

            {/* Active Layers & Quick Swap Controls */}
            <div className="md:col-span-6 space-y-2.5">
              {(
                [
                  { cat: "top" as const, item: currentTop, label: t(lang, "القطعة العلوية", "Top") },
                  { cat: "outerwear" as const, item: currentOuterwear, label: t(lang, "الجاكيت / الطبقة الخارجية", "Outerwear") },
                  { cat: "bottom" as const, item: currentBottom, label: t(lang, "البنطلون / التنورة", "Bottom") },
                  { cat: "shoes" as const, item: currentShoes, label: t(lang, "الحذاء", "Shoes") },
                  { cat: "accessory" as const, item: currentAccessory, label: t(lang, "الإكسسوار", "Accessory") },
                ] as const
              ).map(({ cat, item, label }) => (
                <div
                  key={cat}
                  className="p-3 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item?.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.name}
                        className="w-10 h-10 rounded-lg object-cover border border-[#E4E4E7] shrink-0"
                      />
                    ) : (
                      <div
                        className="w-10 h-10 rounded-lg border border-[#E4E4E7] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: item?.colorHex || "#F4F4F5" }}
                      >
                        <Shirt className="w-4 h-4 text-[#09090B]/70" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#52525B]">{label}</div>
                      <div className="text-xs font-semibold text-[#09090B] truncate">
                        {item ? item.name : t(lang, "غير محدد", "None")}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => cycleCategorySlot(cat)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E7] bg-white hover:bg-zinc-100 text-[11px] text-[#09090B] font-medium flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t(lang, "تبديل", "Swap")}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Part 3: Pinterest-Style Outfit Matcher */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#09090B]">
              {t(lang, "3. منسّق الإطلالات بأسلوب Pinterest", "3. Pinterest-Style AI Outfit Matcher")}
            </h2>
            <p className="text-xs text-[#52525B] mt-1">
              {t(
                lang,
                "اختر المناسبة أو استلهم من جماليات بنترست لينسق Buse AI إطلالات متكاملة من قطع خزانتك الحقيقية.",
                "Pick an occasion or tap Inspire from Pinterest Aesthetics to mix and match looks from your real closet."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="bg-[#F8FAFC] border border-[#E4E4E7] rounded-xl px-3.5 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
            >
              <option value="طلعة كاجوال">{t(lang, "طلعة كاجوال", "Casual Outing")}</option>
              <option value="جامعة / عمل">{t(lang, "جامعة / عمل", "University / Work")}</option>
              <option value="سهرة">{t(lang, "سهرة", "Evening / Dinner")}</option>
              <option value="سفر">{t(lang, "سفر", "Travel")}</option>
            </select>

            <button
              type="button"
              onClick={() => handleMatchOutfits(false)}
              disabled={matchingLoading}
              className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
            >
              {matchingLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              <span>{t(lang, "نسّق إطلالة للمناسبة", "Match Outfit")}</span>
            </button>

            <button
              type="button"
              onClick={() => handleMatchOutfits(true)}
              disabled={matchingLoading}
              className="px-4 py-2 rounded-xl border border-[#09090B] bg-white hover:bg-zinc-100 disabled:opacity-50 text-[#09090B] text-xs font-medium flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t(lang, "استلهم من بنترست", "Inspire from Pinterest Aesthetics")}</span>
            </button>
          </div>
        </div>

        {matchError && (
          <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#09090B] text-xs text-[#09090B]">
            {matchError}
          </div>
        )}

        {moodboard && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E4E4E7]">
              <h3 className="font-display text-sm font-bold text-[#09090B]">
                {moodboard.moodboardTitle}
              </h3>
              <span className="text-xs text-[#52525B]">
                {moodboard.aestheticKeywords.join(" · ")}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {moodboard.outfits.map((look, i) => {
                const pieces = [
                  getItem(look.topId),
                  getItem(look.outerwearId),
                  getItem(look.bottomId),
                  getItem(look.shoesId),
                  getItem(look.accessoryId),
                ].filter((x): x is ClosetItem => Boolean(x));

                return (
                  <div
                    key={i}
                    className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-5 flex flex-col justify-between gap-4 hover:border-[#09090B] transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-[#52525B] font-semibold">
                            {look.aestheticTag}
                          </div>
                          <h4 className="font-display text-sm font-bold text-[#09090B] mt-0.5">
                            {look.lookTitle}
                          </h4>
                        </div>
                        <div className="flex gap-1">
                          {look.paletteHexes.slice(0, 4).map((hx, hi) => (
                            <span
                              key={hi}
                              className="w-4 h-4 rounded-full border border-[#E4E4E7]"
                              style={{ backgroundColor: hx }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Collage of Matched Closet Pieces */}
                      <div className="grid grid-cols-2 gap-2">
                        {pieces.map((p) => (
                          <div
                            key={p.id}
                            className="p-2 rounded-lg border border-[#E4E4E7] bg-white flex items-center gap-2"
                          >
                            {p.imageDataUrl ? (
                              <img
                                src={p.imageDataUrl}
                                alt={p.name}
                                className="w-8 h-8 rounded object-cover shrink-0"
                              />
                            ) : (
                              <span
                                className="w-7 h-7 rounded shrink-0 border border-[#E4E4E7]"
                                style={{ backgroundColor: p.colorHex }}
                              />
                            )}
                            <span className="text-[11px] text-[#09090B] truncate">{p.name}</span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <p className="text-[#52525B] leading-relaxed">
                          <strong className="text-[#09090B]">
                            {t(lang, "تناغم الألوان: ", "Color Harmony: ")}
                          </strong>
                          {look.colorHarmonyNote}
                        </p>
                        <p className="text-[#52525B] leading-relaxed">
                          <strong className="text-[#09090B]">
                            {t(lang, "القصة والملاءمة: ", "Fit & Cut: ")}
                          </strong>
                          {look.cutAndBodyFitNote}
                        </p>
                        <p className="text-[#52525B] text-[11px]">
                          {t(lang, "قطعة مقترحة لإكمال اللوك: ", "Missing piece idea: ")}
                          {look.missingPieceSuggestion}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => applyOutfitToMannequin(look)}
                      className="w-full py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
                    >
                      {t(lang, "جرّب الإطلالة على المجسم", "Try On Mannequin")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Part 2: Digital Wardrobe Uploader & Closet Grid */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#09090B]">
              {t(lang, `2. خزانتي الرقمية (${closetItems.length} قطعة)`, `2. Digital Wardrobe (${closetItems.length} items)`)}
            </h2>
            <p className="text-xs text-[#52525B] mt-1">
              {t(
                lang,
                "ارفع صور ملابسك ليحللها Buse AI Vision تلقائياً (الفئة، اللون، القماش، والموسم) أو أضف قطعة سريعة.",
                "Upload photos of your clothes for automatic Buse AI Vision tagging or add quick items."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!hasConsented) {
                onRequestConsent();
                return;
              }
              clothInputRef.current?.click();
            }}
            disabled={uploadingClothes}
            className="px-4 py-2.5 rounded-xl bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2 transition-colors"
          >
            {uploadingClothes ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{t(lang, "رفع صور ملابس (متعدد)", "Upload Clothing Photos")}</span>
          </button>
          <input
            ref={clothInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => handleClothesUpload(e.target.files)}
            className="hidden"
          />
        </div>

        {uploadStatus && (
          <div className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#09090B]">
            {uploadStatus}
          </div>
        )}

        {/* Quick Manual Garment Adder */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder={t(lang, "إضافة قطعة سريعة (مثال: معطف جملي)", "Quick add item (e.g., Camel Trench Coat)")}
            className="sm:col-span-2 bg-white border border-[#E4E4E7] rounded-lg px-3 py-2 text-xs text-[#09090B] placeholder:text-[#52525B]/60 focus:outline-none focus:border-[#09090B]"
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as ClosetCategory)}
            className="bg-white border border-[#E4E4E7] rounded-lg px-3 py-2 text-xs text-[#09090B] focus:outline-none focus:border-[#09090B]"
          >
            {(Object.keys(CATEGORY_META) as ClosetCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {lang === "en" ? CATEGORY_META[cat].en : CATEGORY_META[cat].ar}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 bg-white border border-[#E4E4E7] rounded-lg px-2.5 py-1">
            <input
              type="color"
              value={quickColorHex}
              onChange={(e) => setQuickColorHex(e.target.value)}
              className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
            />
            <input
              type="text"
              value={quickColorName}
              onChange={(e) => setQuickColorName(e.target.value)}
              className="w-full bg-transparent text-xs text-[#09090B] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleQuickAddItem}
            disabled={!quickName.trim()}
            className="px-3 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, "إضافة", "Add")}</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] w-fit">
          <button
            type="button"
            onClick={() => setClosetFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              closetFilter === "all"
                ? "bg-[#09090B] text-white"
                : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
            }`}
          >
            {t(lang, "الكل", "All")} ({closetItems.length})
          </button>
          {(Object.keys(CATEGORY_META) as ClosetCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setClosetFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                closetFilter === cat
                  ? "bg-[#09090B] text-white"
                  : "text-[#52525B] hover:text-[#09090B] hover:bg-zinc-200/60"
              }`}
            >
              {lang === "en" ? CATEGORY_META[cat].en : CATEGORY_META[cat].ar}
            </button>
          ))}
        </div>

        {/* Closet Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleCloset.map((rawItem) => {
            const item = localizeClosetItem(rawItem, lang);
            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E4E4E7] bg-white flex items-center justify-center relative">
                    {item.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center gap-2"
                        style={{ backgroundColor: `${item.colorHex}22` }}
                      >
                        <Shirt className="w-10 h-10" style={{ color: item.colorHex }} />
                        <span className="text-[11px] text-[#52525B]">{item.colorName}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#52525B]">
                      <span>
                        {lang === "en"
                          ? CATEGORY_META[item.category].en
                          : CATEGORY_META[item.category].ar}
                      </span>
                      <span>{item.season}</span>
                    </div>
                    <h4 className="text-xs font-bold text-[#09090B] mt-0.5 truncate">{item.name}</h4>
                    <p className="text-[11px] text-[#52525B] mt-0.5">
                      {item.colorName} · {item.fabric}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4E7]">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.category === "top") setActiveTopId(item.id);
                      else if (item.category === "bottom") setActiveBottomId(item.id);
                      else if (item.category === "outerwear") setActiveOuterwearId(item.id);
                      else if (item.category === "shoes") setActiveShoesId(item.id);
                      else setActiveAccessoryId(item.id);
                    }}
                    className="text-[11px] font-semibold text-[#09090B] hover:underline underline-offset-4"
                  >
                    {t(lang, "ارتداء على المجسم", "Wear on Mannequin")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveCloset(closetItems.filter((c) => c.id !== item.id))}
                    aria-label={t(lang, "حذف القطعة", "Delete item")}
                    className="p-1 text-[#52525B] hover:text-[#09090B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Saved Favorite Outfits */}
        {savedOutfits.length > 0 && (
          <div className="pt-4 border-t border-[#E4E4E7] space-y-3">
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              {t(lang, `الإطلالات المحفوظة (${savedOutfits.length})`, `Saved Favorite Looks (${savedOutfits.length})`)}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedOutfits.map((look) => (
                <div
                  key={look.id}
                  className="p-4 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#09090B] truncate">{look.lookTitle}</div>
                    <p className="text-[11px] text-[#52525B] truncate mt-0.5">{look.note}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTopId(look.topId || null);
                        setActiveBottomId(look.bottomId || null);
                        setActiveOuterwearId(look.outerwearId || null);
                        setActiveShoesId(look.shoesId || null);
                        setActiveAccessoryId(look.accessoryId || null);
                        setActiveLookTitle(look.lookTitle);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-white text-[11px] font-medium"
                    >
                      {t(lang, "ارتداء", "Wear")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveOutfits(savedOutfits.filter((o) => o.id !== look.id))
                      }
                      className="p-1 text-[#52525B] hover:text-[#09090B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
