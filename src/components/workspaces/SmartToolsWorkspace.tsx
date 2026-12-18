import { useMemo, useState } from "react";
import {
  Backpack,
  Brain,
  CalendarClock,
  Check,
  Download,
  Gamepad2,
  Gift,
  HeartPulse,
  ImagePlus,
  Lightbulb,
  Map,
  MessageCircleMore,
  Pencil,
  Plane,
  RotateCw,
  Save,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import type { AppLang } from "../../types";
import { postGemini } from "../../utils/api";

interface SmartToolsWorkspaceProps { lang: AppLang; }
type ToolId = "project" | "game" | "pins" | "canvas" | "memory" | "templates" | "closet" | "capsule" | "room" | "panic" | "dupes" | "trip" | "gift" | "cv" | "calories";
interface Project { id: string; idea: string; name: string; slogan: string; plan: string; marketing: string; tasks: string[]; }
interface Pin { id: string; board: string; url: string; title: string; tags: string; }
interface Memory { id: string; key: string; value: string; }

const read = <T,>(key: string, fallback: T): T => { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const text = (lang: AppLang, ar: string, en: string) => lang === "ar" ? ar : en;

const labels = {
  ar: {
    title: "أدوات Buse الذكية", subtitle: "حوّل فكرتك إلى مشروع، لعبة، لوحة إلهام، أو خطة قابلة للتنفيذ.", generate: "توليد", save: "حفظ", delete: "حذف", empty: "اكتب التفاصيل للبدء.", idea: "الفكرة الخام", project: "من الفكرة إلى المشروع", game: "صانع الألعاب الفعلي", pins: "Buse Pins", canvas: "Live AI Canvas", memory: "ماذا يتذكر Buse عني؟", templates: "مكتبة القوالب", closet: "منسّق الملابس", capsule: "كبسولة الزمن", room: "غرفة المستشارين", panic: "زر الطوارئ", dupes: "البدائل الاقتصادية", trip: "الرحلات والويك إند", gift: "صانع الهدايا", cv: "السيرة والمقابلات", calories: "السعرات العالمية", name: "اسم المشروع", slogan: "الشعار", plan: "خطة العمل", marketing: "نص تسويقي", tasks: "المهام", add: "إضافة", update: "تحديث", input: "اكتب هنا...", improve: "حسّن", shorten: "اختصر", beautify: "اجعله أجمل", translate: "ترجم", board: "اسم اللوحة", imageUrl: "رابط الصورة", tags: "الوسوم", addPin: "إضافة Pin", export: "تصدير HTML", run: "تشغيل", difficulty: "الصعوبة", memoryKey: "المعلومة", memoryValue: "القيمة", paused: "الذاكرة متوقفة مؤقتاً", pause: "إيقاف الذاكرة", resume: "تشغيل الذاكرة", templateUse: "استخدام القالب", choose: "اختيار عشوائي", unlock: "تاريخ الفتح", lock: "قفل الكبسولة"
  },
  en: {
    title: "Buse Smart Tools", subtitle: "Turn an idea into a project, game, inspiration board, or actionable plan.", generate: "Generate", save: "Save", delete: "Delete", empty: "Write details to get started.", idea: "Raw idea", project: "Idea to Project", game: "Playable Game Maker", pins: "Buse Pins", canvas: "Live AI Canvas", memory: "What Buse remembers", templates: "Template Library", closet: "Virtual Closet", capsule: "Time Capsule", room: "Three-Advisor Room", panic: "Panic Button", dupes: "Budget Alternatives", trip: "Trip & Weekend", gift: "Gift Genius", cv: "CV & Interview", calories: "Global Calories", name: "Project name", slogan: "Slogan", plan: "Plan", marketing: "Marketing copy", tasks: "Tasks", add: "Add", update: "Update", input: "Write here...", improve: "Improve", shorten: "Shorten", beautify: "Make beautiful", translate: "Translate", board: "Board name", imageUrl: "Image URL", tags: "Tags", addPin: "Add Pin", export: "Export HTML", run: "Run", difficulty: "Difficulty", memoryKey: "Memory", memoryValue: "Value", paused: "Memory is paused", pause: "Pause memory", resume: "Resume memory", templateUse: "Use template", choose: "Choose randomly", unlock: "Unlock date", lock: "Lock capsule"
  }
} as const;

const toolMeta: Array<{ id: ToolId; icon: typeof Sparkles; ar: string; en: string }> = [
  { id: "project", icon: Lightbulb, ar: "من الفكرة إلى المشروع", en: "Idea to Project" }, { id: "game", icon: Gamepad2, ar: "صانع الألعاب الفعلي", en: "Playable Game Maker" }, { id: "pins", icon: ImagePlus, ar: "Buse Pins", en: "Buse Pins" }, { id: "canvas", icon: WandSparkles, ar: "محرر النتائج الحي", en: "Live AI Canvas" }, { id: "memory", icon: Brain, ar: "الذاكرة الشفافة", en: "Transparent Memory" }, { id: "templates", icon: Backpack, ar: "مكتبة القوالب", en: "Template Library" }, { id: "closet", icon: Backpack, ar: "منسّق الملابس", en: "Virtual Closet" }, { id: "capsule", icon: CalendarClock, ar: "كبسولة الزمن", en: "Time Capsule" }, { id: "room", icon: Users, ar: "غرفة المستشارين", en: "Advisor Room" }, { id: "panic", icon: HeartPulse, ar: "زر الطوارئ", en: "Panic Button" }, { id: "dupes", icon: ShoppingBag, ar: "البدائل الاقتصادية", en: "Budget Alternatives" }, { id: "trip", icon: Plane, ar: "الرحلات والويك إند", en: "Trip & Weekend" }, { id: "gift", icon: Gift, ar: "صانع الهدايا", en: "Gift Genius" }, { id: "cv", icon: Sparkles, ar: "السيرة والمقابلات", en: "CV & Interview" }, { id: "calories", icon: Backpack, ar: "السعرات العالمية", en: "Global Calories" }
];

const templates = [
  ["متجر إلكتروني", "خطط متجراً من الجمهور والمنتج إلى التسويق والمهام."], ["تطبيق طلابي", "حوّل مشكلة طلابية إلى نسخة MVP وشاشات وخطة اختبار."], ["قناة محتوى", "أنشئ هوية القناة و20 فكرة وتقويم نشر."], ["مشروع تخرج", "ابنِ أهداف المشروع ونطاقه وخطة التقرير والعرض."], ["مركبة فضائية", "صمّم لعبة تتجنب النيازك وتجمع الطاقة."], ["غرفة ألغاز", "أنشئ قصة وألغازاً وتلميحات ونظام نقاط."], ["مغامرة قفز", "صمّم لعبة منصات بمراحل وعقبات وقدرة خاصة."], ["تحدي سرعة", "ابنِ لعبة أركيد بجولات قصيرة ولوحة نتائج."], ["مراجعة امتحانات", "وزّع المواد على جدول مع اختبارات وفترات راحة."], ["ملخص درس", "حوّل الدرس إلى شرح وأسئلة وبطاقات حفظ."], ["جدول أسبوعي", "وازن الدراسة والهوايات والنوم والمهام."], ["تعلم لغة", "أنشئ خطة 30 يوماً للمفردات والاستماع والمحادثة."]
];

function gameHtml(title: string, difficulty: string) {
  const safe = title.replace(/[<>&"']/g, "");
  return `<!doctype html><html><body style="margin:0;background:#09090b;color:white;font-family:system-ui;text-align:center"><canvas id="game" width="640" height="360" style="max-width:100%;background:linear-gradient(#111827,#312e81)"></canvas><p>Use ← → to move. Collect the stars!</p><script>const c=document.getElementById('game'),x=c.getContext('2d');let p={x:300,y:300},stars=[{x:100,y:100},{x:450,y:160},{x:250,y:220}],score=0;document.onkeydown=e=>{if(e.key==='ArrowLeft')p.x-=18;if(e.key==='ArrowRight')p.x+=18};function loop(){x.clearRect(0,0,c.width,c.height);x.fillStyle='#22d3ee';x.fillRect(p.x,p.y,30,30);x.fillStyle='#facc15';stars.forEach(s=>{x.beginPath();x.arc(s.x,s.y,10,0,7);x.fill();if(Math.hypot(p.x-s.x,p.y-s.y)<30){s.x=Math.random()*600;s.y=50+Math.random()*230;score++}});x.fillStyle='white';x.fillText('${safe} · ${difficulty} · Score: '+score,15,25);requestAnimationFrame(loop)}loop();</script></body></html>`;
}

export function SmartToolsWorkspace({ lang }: SmartToolsWorkspaceProps) {
  const l = labels[lang];
  const [active, setActive] = useState<ToolId>(() => read<ToolId>("buse_smart_active", "project"));
  const [input, setInput] = useState(""); const [loading, setLoading] = useState(false); const [notice, setNotice] = useState("");
  const [projects, setProjects] = useState<Project[]>(() => read<Project[]>("buse_projects_v2", []));
  const [project, setProject] = useState<Project | null>(null);
  const [game, setGame] = useState(() => read<string>("buse_game_html_v1", gameHtml("Star Collector", "easy")));
  const [difficulty, setDifficulty] = useState("easy");
  const [pins, setPins] = useState<Pin[]>(() => read<Pin[]>("buse_pins_v1", [])); const [board, setBoard] = useState("My Dreams"); const [imageUrl, setImageUrl] = useState(""); const [tags, setTags] = useState("");
  const [canvas, setCanvas] = useState(() => read<string>("buse_canvas_v1", ""));
  const [memories, setMemories] = useState<Memory[]>(() => read<Memory[]>("buse_transparent_memory_v1", [])); const [memoryPaused, setMemoryPaused] = useState(() => read<boolean>("buse_memory_paused_v1", false)); const [memoryKey, setMemoryKey] = useState(""); const [memoryValue, setMemoryValue] = useState("");
  const [capsuleDate, setCapsuleDate] = useState(""); const [capsuleText, setCapsuleText] = useState("");
  const meta = useMemo(() => toolMeta.map((item) => ({ ...item, title: lang === "ar" ? item.ar : item.en })), [lang]);
  const saveNotice = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 1800); };
  const apiFallback = (kind: ToolId, value: string) => {
    const ar = lang === "ar"; const v = value.trim() || (ar ? "فكرة جديدة" : "a new idea");
    if (kind === "project") return `${ar ? "الخطة: ابدأ بتحديد المستخدم والمشكلة، ثم أنشئ نسخة أولية خلال أسبوع، اختبرها مع 3 أشخاص، وحسّنها قبل الإطلاق." : "Plan: define the user and problem, build a one-week prototype, test it with three people, and improve it before launch."}`;
    if (kind === "canvas") return `${ar ? "نسخة محسّنة: " : "Improved version: "}${v}. ${ar ? "اجعل الفكرة أوضح، أضف نتيجة قابلة للقياس، وأنهِ بدعوة مباشرة للفعل." : "Make the idea clearer, add a measurable outcome, and end with a direct call to action."}`;
    return `${ar ? "اقتراح Buse: " : "Buse suggestion: "}${v}. ${ar ? "قسّمها إلى خطوة صغيرة اليوم ثم راجع النتيجة." : "Break it into one small step today and review the result."}`;
  };
  async function generateProject() {
    if (!input.trim()) return; setLoading(true);
    let plan = apiFallback("project", input);
    try { const response = await postGemini<{ reply: string }>("/api/gemini/chat", { message: `${lang === "ar" ? "حوّل هذه الفكرة إلى مشروع كامل مع اسم وشعار وخطة ومهام ونص تسويقي: " : "Turn this idea into a complete project with a name, slogan, plan, tasks, and marketing copy: "}${input}` }); plan = response.reply || plan; } catch {}
    const next: Project = { id: `project-${Date.now()}`, idea: input, name: input.slice(0, 32), slogan: lang === "ar" ? "فكرة صغيرة، أثر كبير" : "Small idea, real impact", plan, marketing: lang === "ar" ? `جرّب ${input} مع Buse AI وابدأ بخطوتك الأولى اليوم.` : `Try ${input} with Buse AI and take your first step today.`, tasks: [lang === "ar" ? "تحديد المشكلة والجمهور" : "Define the problem and audience", lang === "ar" ? "إنشاء نسخة أولية" : "Build a prototype", lang === "ar" ? "اختبار الفكرة" : "Test the idea", lang === "ar" ? "الإطلاق والتحسين" : "Launch and improve"] };
    setProject(next); setProjects((prev) => { const updated = [next, ...prev]; write("buse_projects_v2", updated); return updated; }); setLoading(false); saveNotice(l.save);
  }
  function createGame() { const html = gameHtml(input || "Star Collector", difficulty); setGame(html); write("buse_game_html_v1", html); saveNotice(l.save); }
  function download(name: string, content: string, type = "text/html") { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
  function addPin() { if (!imageUrl.trim()) return; const next = { id: `pin-${Date.now()}`, board, url: imageUrl, title: input || board, tags }; const updated = [next, ...pins]; setPins(updated); write("buse_pins_v1", updated); setImageUrl(""); saveNotice(l.save); }
  function addMemory() { if (!memoryKey.trim() || memoryPaused) return; const updated = [...memories, { id: `mem-${Date.now()}`, key: memoryKey, value: memoryValue }]; setMemories(updated); write("buse_transparent_memory_v1", updated); setMemoryKey(""); setMemoryValue(""); }
  function useTemplate(template: string) { setActive(template.includes("игр") || template.includes("game") ? "game" : template.includes("درس") || template.includes("exam") || template.includes("لغة") ? "canvas" : "project"); setInput(template); }
  function transform(action: string) { const prefix = lang === "ar" ? `${action}: ` : `${action}: `; const next = `${prefix}${canvas || input || l.empty}`; setCanvas(next); write("buse_canvas_v1", next); }
  function renderTool() {
    if (active === "project") return <div className="space-y-4"><textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={l.idea} className="min-h-24 w-full rounded-xl border p-3 text-sm" /><button onClick={generateProject} disabled={loading} className="rounded-xl bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{loading ? "..." : l.generate}</button>{project && <div className="grid gap-3 rounded-xl bg-zinc-50 p-4 sm:grid-cols-2"><div><p className="text-xs text-zinc-500">{l.name}</p><input value={project.name} onChange={(e) => setProject({ ...project, name: e.target.value })} className="mt-1 w-full rounded-lg border p-2" /><p className="mt-3 text-xs text-zinc-500">{l.slogan}</p><input value={project.slogan} onChange={(e) => setProject({ ...project, slogan: e.target.value })} className="mt-1 w-full rounded-lg border p-2" /></div><div><p className="text-xs text-zinc-500">{l.tasks}</p>{project.tasks.map((task, i) => <label key={task} className="mt-2 flex gap-2 text-sm"><input type="checkbox" />{task}</label>)}</div><div><p className="text-xs text-zinc-500">{l.plan}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{project.plan}</p></div><div><p className="text-xs text-zinc-500">{l.marketing}</p><p className="mt-1 text-sm leading-6">{project.marketing}</p></div></div>}</div>;
    if (active === "game") return <div className="space-y-3"><div className="flex flex-wrap gap-2"><input value={input} onChange={(e) => setInput(e.target.value)} placeholder={l.idea} className="min-w-0 flex-1 rounded-lg border p-2 text-sm" /><select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="rounded-lg border p-2 text-sm"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select><button onClick={createGame} className="rounded-lg bg-black px-3 py-2 text-sm text-white">{l.run}</button></div><iframe title="Buse playable game" srcDoc={game} className="h-[360px] w-full rounded-xl border bg-black" sandbox="allow-scripts" /><button onClick={() => download("buse-game.html", game)} className="rounded-lg border px-3 py-2 text-sm"><Download className="me-2 inline h-4 w-4" />{l.export}</button></div>;
    if (active === "pins") return <div className="space-y-4"><div className="grid gap-2 sm:grid-cols-4"><input value={board} onChange={(e) => setBoard(e.target.value)} placeholder={l.board} className="rounded-lg border p-2 text-sm" /><input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder={l.imageUrl} className="rounded-lg border p-2 text-sm sm:col-span-2" /><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder={l.tags} className="rounded-lg border p-2 text-sm" /></div><button onClick={addPin} className="rounded-lg bg-black px-3 py-2 text-sm text-white"><ImagePlus className="me-2 inline h-4 w-4" />{l.addPin}</button><div className="columns-2 gap-3 sm:columns-3">{pins.map((pin) => <article key={pin.id} className="mb-3 break-inside-avoid overflow-hidden rounded-xl border bg-white"><img src={pin.url} alt={pin.title} className="w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} /><div className="p-3 text-xs"><b>{pin.title}</b><p className="mt-1 text-zinc-500">{pin.tags}</p><button onClick={() => setInput(pin.title)} className="mt-2 underline">{l.generate}</button></div></article>)}</div></div>;
    if (active === "canvas") return <div className="space-y-3"><textarea value={canvas || input} onChange={(e) => { setCanvas(e.target.value); write("buse_canvas_v1", e.target.value); }} placeholder={l.input} className="min-h-48 w-full rounded-xl border p-3 text-sm" /><div className="flex flex-wrap gap-2">{[l.improve, l.shorten, l.beautify, l.translate].map((action) => <button key={action} onClick={() => transform(action)} className="rounded-lg border px-3 py-2 text-sm">{action}</button>)}</div></div>;
    if (active === "memory") return <div className="space-y-4"><div className="flex items-center justify-between rounded-xl bg-zinc-50 p-3"><span className="text-sm">{memoryPaused ? l.paused : l.memory}</span><button onClick={() => { const next = !memoryPaused; setMemoryPaused(next); write("buse_memory_paused_v1", next); }} className="rounded-lg border px-3 py-2 text-xs">{memoryPaused ? l.resume : l.pause}</button></div><div className="grid gap-2 sm:grid-cols-2"><input value={memoryKey} onChange={(e) => setMemoryKey(e.target.value)} placeholder={l.memoryKey} className="rounded-lg border p-2 text-sm" /><input value={memoryValue} onChange={(e) => setMemoryValue(e.target.value)} placeholder={l.memoryValue} className="rounded-lg border p-2 text-sm" /></div><button onClick={addMemory} className="rounded-lg bg-black px-3 py-2 text-sm text-white">{l.add}</button>{memories.map((memory) => <div key={memory.id} className="flex items-center justify-between gap-3 rounded-xl border p-3 text-sm"><span><b>{memory.key}</b><span className="ms-2 text-zinc-500">{memory.value}</span></span><button onClick={() => { const updated = memories.filter((m) => m.id !== memory.id); setMemories(updated); write("buse_transparent_memory_v1", updated); }}><Trash2 className="h-4 w-4" /></button></div>)}</div>;
    if (active === "templates") return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{templates.map(([name, description]) => <div key={name} className="rounded-xl border p-4"><h3 className="font-bold">{name}</h3><p className="mt-2 text-sm text-zinc-500">{description}</p><button onClick={() => useTemplate(name)} className="mt-3 rounded-lg bg-black px-3 py-2 text-xs text-white">{l.templateUse}</button></div>)}</div>;
    return <div className="space-y-3"><textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={l.input} className="min-h-28 w-full rounded-xl border p-3 text-sm" /><button onClick={() => setCanvas(apiFallback(active, input))} className="rounded-lg bg-black px-4 py-2 text-sm text-white">{l.generate}</button>{active === "capsule" && <div className="flex gap-2"><input type="date" value={capsuleDate} onChange={(e) => setCapsuleDate(e.target.value)} className="rounded-lg border p-2" /><button onClick={() => { setCapsuleText(input); write("buse_capsule_v1", { input, date: capsuleDate }); }} className="rounded-lg border px-3">{l.lock}</button></div>}<p className="whitespace-pre-wrap rounded-xl bg-zinc-50 p-4 text-sm leading-7">{canvas || l.empty}</p></div>;
  }
  return <section className="space-y-5"><div><h1 className="font-display text-2xl font-bold">{l.title}</h1><p className="mt-1 text-sm text-zinc-500">{l.subtitle}</p></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{meta.map(({ id, icon: Icon, title }) => <button key={id} onClick={() => { setActive(id); write("buse_smart_active", id); }} className={`rounded-xl border p-3 text-start ${active === id ? "border-black bg-zinc-100" : "hover:border-zinc-400"}`}><Icon className="mb-2 h-5 w-5" /><span className="text-sm font-bold">{title}</span></button>)}</div><div className="rounded-2xl border bg-white p-4 sm:p-5">{notice && <div className="mb-3 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800"><Check className="me-1 inline h-4 w-4" />{notice}</div>}<div className="mb-4 flex items-center justify-between"><h2 className="font-bold">{meta.find((m) => m.id === active)?.title}</h2><button onClick={() => setInput("")} className="text-zinc-400"><X className="h-4 w-4" /></button></div>{renderTool()}</div></section>;
}
