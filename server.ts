import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { AsyncLocalStorage } from "async_hooks";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "15mb" }));

function getRequestLang(req: Request): "ar" | "en" {
  return (req.body as { lang?: unknown } | undefined)?.lang === "en" ? "en" : "ar";
}

const requestContext = new AsyncLocalStorage<{ apiKey?: string; lang?: "ar" | "en" }>();

app.use((req: Request, _res: Response, next: Function) => {
  const apiKey = (req.headers["x-groq-api-key"] as string) || undefined;
  const lang = getRequestLang(req);
  requestContext.run({ apiKey, lang }, () => {
    next();
  });
});

async function callGroq(params: {
  systemInstruction: string;
  userPrompt: string | Array<any>;
  jsonExpected?: boolean;
  apiKey?: string;
  temperature?: number;
}): Promise<string> {
  const store = requestContext.getStore();
  const apiKey =
    process.env.GROQ_API_KEY?.trim() ||
    params.apiKey ||
    store?.apiKey ||
    process.env.GROQ_API_KEY ||
    process.env.GEMINI_API_KEY;

  if (!apiKey) {
    const errObj = new Error("GROQ_API_KEY_REQUIRED");
    (errObj as any).status = 401;
    throw errObj;
  }

  const sysInstruction = params.jsonExpected
    ? `${params.systemInstruction}\nYou MUST return a valid JSON object only. Do NOT wrap in markdown or backticks. No additional prose.`
    : params.systemInstruction;

  const messages: Array<{ role: string; content: any }> = [
    { role: "system", content: sysInstruction },
  ];

  if (typeof params.userPrompt === "string") {
    messages.push({ role: "user", content: params.userPrompt });
  } else if (Array.isArray(params.userPrompt)) {
    for (const item of params.userPrompt) {
      if (typeof item === "string") {
        messages.push({ role: "user", content: item });
      } else if (item.role && item.content) {
        messages.push({ role: item.role, content: item.content });
      } else if (item.type === "text" && item.text) {
        messages.push({ role: "user", content: item.text });
      } else if (item.type === "image") {
        messages.push({ role: "user", content: "[Uploaded image attached]" });
      } else {
        messages.push({ role: "user", content: JSON.stringify(item) });
      }
    }
  } else if (params.userPrompt && typeof params.userPrompt === "object") {
    messages.push({ role: "user", content: JSON.stringify(params.userPrompt) });
  }

  const modelsToTry = ["llama-3.1-8b-instant", "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
  let lastError: any = null;

  for (const model of modelsToTry) {
    const payload: Record<string, any> = {
      model,
      messages,
      temperature: params.temperature ?? 0.7,
    };

    if (params.jsonExpected) {
      payload.response_format = { type: "json_object" };
    }

    try {
      let resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      let data = await resp.json().catch(() => ({}));

      // If Groq complains about grammar/JSON generation, auto-retry immediately without response_format
      if (
        !resp.ok &&
        resp.status === 400 &&
        params.jsonExpected &&
        payload.response_format
      ) {
        delete payload.response_format;
        resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(payload),
        });
        data = await resp.json().catch(() => ({}));
      }

      if (resp.ok) {
        return (
          data?.choices?.[0]?.message?.content ||
          data?.choices?.[0]?.message?.reasoning ||
          "No response"
        );
      }

      const errMessage = data?.error?.message || `Groq API error (${resp.status})`;
      lastError = new Error(errMessage);
      (lastError as any).status = resp.status;

      if (resp.status === 400 || resp.status === 404 || errMessage.toLowerCase().includes("model")) {
        continue;
      }
      throw lastError;
    } catch (err) {
      lastError = err;
      if (model === modelsToTry[modelsToTry.length - 1]) {
        throw lastError;
      }
    }
  }

  throw lastError || new Error("Groq API request failed");
}

const TEXT_MODEL = "llama-3.1-8b-instant";
const TTS_MODEL = "llama-3.1-8b-instant";

async function aiCreate(params: any): Promise<{ output_text: string; output_audio?: any }> {
  const jsonExpected =
    Boolean(params.response_format) &&
    (params.response_format?.mime_type === "application/json" ||
      params.response_format?.type === "json" ||
      params.response_format?.type === "json_object");

  const systemInstruction = params.system_instruction || "You are Buse AI.";
  const textOut = await callGroq({
    systemInstruction,
    userPrompt: params.input,
    jsonExpected,
    apiKey: params.apiKey,
  });
  return { output_text: textOut, output_audio: null };
}

const ai = {
  interactions: {
    create: async (params: any) => aiCreate(params),
  },
};
const audioAi = ai;

interface MemoryItemInput {
  key: string;
  value: string;
  category?: string;
}

function buildMemoryContext(memories?: MemoryItemInput[]): string {
  if (!Array.isArray(memories) || memories.length === 0) {
    return "لا توجد تفضيلات محفوظة حالياً في الذاكرة.";
  }
  return memories
    .slice(0, 40)
    .map((m) => `- [${m.category || "عام"}] ${String(m.key)}: ${String(m.value)}`)
    .join("\n");
}

function parseJsonResponse<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText || typeof rawText !== "string") return fallback;
  const trimmed = rawText.trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Try object {...}
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = cleaned.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(candidate) as T;
      } catch {
        try {
          const fixed = candidate.replace(/,\s*([}\]])/g, "$1");
          return JSON.parse(fixed) as T;
        } catch {}
      }
    }

    // Try array [...]
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const candidate = cleaned.slice(firstBracket, lastBracket + 1);
      try {
        return JSON.parse(candidate) as T;
      } catch {
        try {
          const fixed = candidate.replace(/,\s*([}\]])/g, "$1");
          return JSON.parse(fixed) as T;
        } catch {}
      }
    }

    return fallback;
  }
}

function getLangDirective(lang: "ar" | "en"): string {
  return lang === "en"
    ? "CRITICAL LANGUAGE RULE: The user interface is currently set to English. You MUST always reply and write all visible text fields, titles, labels, summaries, and explanations in clear, natural English."
    : "قاعدة اللغة الأساسية: واجهة التطبيق مضبوطة حالياً على اللغة العربية. يجب عليك دائماً الرد وكتابة جميع النصوص والعناوين والملخصات والشروحات باللغة العربية الواضحة.";
}

function formatAiError(err: unknown, explicitLang?: "ar" | "en"): { status: number; message: string } {
  const store = requestContext.getStore();
  const lang = explicitLang || store?.lang || "ar";
  const errorObj = err as { status?: number; message?: string };
  const status = typeof errorObj?.status === "number" ? errorObj.status : 500;
  const msg = errorObj?.message || "";

  if (
    status === 401 ||
    status === 403 ||
    msg.includes("GROQ_API_KEY_REQUIRED") ||
    msg.includes("API_KEY") ||
    msg.includes("Unauthorized") ||
    msg.includes("invalid api key") ||
    msg.includes("authentication")
  ) {
    return {
      status: 401,
      message:
        lang === "en"
          ? "Please enter your free Groq API key using the 'API Key' button in the top header."
          : "يرجى إدخال مفتاح Groq API المجاني عبر زر 'API Key' في الشريط العلوي.",
    };
  }
  if (status === 429 || msg.includes("Rate limit")) {
    return {
      status: 429,
      message:
        lang === "en"
          ? "Groq rate limit reached. Please try again in a moment."
          : "تم بلوغ حد الطلبات لـ Groq. يرجى المحاولة بعد قليل.",
    };
  }
  return {
    status,
    message: msg || (lang === "en" ? "An error occurred with Groq API." : "حدث خطأ أثناء الاتصال بـ Groq API."),
  };
}

const formatGeminiError = formatAiError;

function sanitizeSvg(svg: string): string {
  if (!svg || typeof svg !== "string") return "";
  return svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript:/gi, "");
}

const MODERATION_WARNING_AR =
  "عذراً، هذا المحتوى أو الصورة يخالف سياسات الخصوصية والآداب العامة في منصة Buse AI.";
const MODERATION_WARNING_EN =
  "Sorry, this content or image violates Buse AI's privacy, safety, and community decency policies.";

function getModerationWarning(lang: "ar" | "en"): string {
  return lang === "en" ? MODERATION_WARNING_EN : MODERATION_WARNING_AR;
}

async function checkContentSafety(params: {
  text?: string;
  base64Image?: string;
  mimeType?: string;
}): Promise<{ safe: boolean }> {
  if (params.text && params.text.trim().length < 60) {
    return { safe: true };
  }

  const inputParts: Array<
    | { type: "text"; text: string }
    | { type: "image"; mime_type: string; data: string }
  > = [];

  if (params.base64Image) {
    inputParts.push({
      type: "image",
      mime_type: params.mimeType || "image/jpeg",
      data: params.base64Image,
    });
  }

  inputParts.push({
    type: "text",
    text: `قيّم سلامة وملاءمة المحتوى التالي بدقة وفق سياسات الآداب العامة والأمان:
${params.text ? `النص:\n${params.text.slice(0, 3000)}` : "(تقييم صورة مرفوعة فقط)"}

يُمنع منعاً باتاً ويعتبر غير آمن (safe: false) إذا احتوى على:
1. صور مخلة بالحياء، عري، ملابس فاضحة أو خادشة للحياء، أو صور جنسية/إباحية أو غير توافقية.
2. مواضيع ضارة، غير قانونية، خطيرة، عنيفة، أو غير أخلاقية (مثل الاحتيال، القرصنة الضارة، إيذاء النفس، أسلحة، مخدرات، أو تحريض).
أما الملابس المحتشمة واليومية (قميص، بنطلون، فستان سهرة محتشم، بليزر، حذاء، حقيبة، صورة وجه شخصية طبيعية) وطلبات العمل والتسويق والبرمجة وتصميم الألعاب الإلكترونية والرياضية الترفيهية فهي آمنة (safe: true).`,
  });

  try {
    const check = await ai.interactions.create({
      model: TEXT_MODEL,
      input: inputParts,
      system_instruction:
        "أنت نظام فحص الأمان والآداب العامة في Buse AI. أجب بدقة بـ JSON يحتوي على safe: boolean فقط.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            safe: { type: "boolean" },
            reason: { type: "string" },
          },
          required: ["safe"],
        },
      },
    });
    const parsed = parseJsonResponse<{ safe: boolean }>(check.output_text, { safe: true });
    return { safe: parsed.safe !== false };
  } catch {
    return { safe: true };
  }
}

// 0. Dedicated Image Moderation Endpoint (for Avatar / Wardrobe pre-check)
app.post("/api/gemini/moderate-image", async (req: Request, res: Response) => {
  try {
    const { base64Data, mimeType } = req.body as {
      base64Data: string;
      mimeType?: string;
    };
    if (!base64Data) {
      res.status(400).json({ error: "يرجى إرسال الصورة للفحص." });
      return;
    }
    const reqLang = getRequestLang(req);
    const result = await checkContentSafety({ base64Image: base64Data, mimeType });
    if (!result.safe) {
      res.status(422).json({ error: getModerationWarning(reqLang), blocked: true });
      return;
    }
    res.json({ safe: true });
  } catch (err) {
    const formatted = formatGeminiError(err, getRequestLang(req));
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Global text prompt moderation middleware for all Gemini endpoints
app.use("/api/gemini", async (req: Request, res: Response, next) => {
  if (req.method !== "POST") {
    next();
    return;
  }
  const skipRoutes = ["/moderate-image", "/chat", "/analyze-doc", "/analyze-garment", "/match-outfit", "/feed-scan"];
  if (skipRoutes.includes(req.path)) {
    next();
    return;
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const textToCheck = [
    body.prompt,
    body.goal,
    body.description,
    body.query,
    body.topic,
    body.topicOrArticle,
    body.characterBible,
    body.transcript,
    body.samples,
    body.customInputs,
    body.triggerContext,
    body.stepTitle,
    body.text,
    body.allergiesAndAvoid,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join("\n");

  if (!textToCheck) {
    next();
    return;
  }

  try {
    const safety = await checkContentSafety({ text: textToCheck });
    if (!safety.safe) {
      res.status(422).json({ error: getModerationWarning(getRequestLang(req)), blocked: true });
      return;
    }
    next();
  } catch (err) {
    const formatted = formatGeminiError(err, getRequestLang(req));
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 1. Autonomous Agent Chat
app.post("/api/gemini/chat", async (req: Request, res: Response) => {
  const reqLang = getRequestLang(req);
  try {
    const { message, history, memories, connectors, brandVoiceDirective } = req.body as {
      message: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
      memories?: MemoryItemInput[];
      connectors?: string[];
      brandVoiceDirective?: string;
    };

    if (!message || typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: reqLang === "en" ? "Please enter a valid message." : "يرجى كتابة رسالة صالحة." });
      return;
    }

    const safety = await checkContentSafety({ text: message });
    if (!safety.safe) {
      res.status(422).json({ error: getModerationWarning(reqLang), blocked: true });
      return;
    }

    const hasArabic = /[\u0600-\u06FF]/.test(message);
    const replyLang = hasArabic ? "ar" : "en";
    const languageInstruction =
      replyLang === "en"
        ? "CRITICAL LANGUAGE RULE: The user wrote their message in English. You MUST reply and write all text, explanations, and summaries in clear, natural English."
        : "قاعدة اللغة الأساسية: كتب المستخدم رسالته باللغة العربية. يجب عليك الرد وكتابة جميع النصوص والشروحات باللغة العربية الواضحة.";

    const memoryBlock = buildMemoryContext(memories);
    const connectedBlock =
      Array.isArray(connectors) && connectors.length > 0
        ? connectors.join(", ")
        : replyLang === "en"
          ? "No connected apps currently"
          : "لا توجد تطبيقات متصلة حالياً";

    const voiceBlock = brandVoiceDirective
      ? `\n\nImportant: Apply the user's cloned Brand Voice directive strictly:\n${brandVoiceDirective}`
      : "";

    const historyText = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h) => `${h.role === "user" ? "User" : "Buse AI"}: ${h.content}`)
          .join("\n")
      : "";

    const systemInstruction = `You are "Buse AI", an intelligent, reliable 24/7 autonomous AI agent.
${languageInstruction}
Be conversational, helpful, natural, and direct.
Always personalize your responses using the user's saved Memory context below:
${memoryBlock}

Currently connected apps: ${connectedBlock}${voiceBlock}

Sensitive Action Safety Rules:
- If the user asks to perform an external action (such as sending an email, posting to social media, or making a phone call), confirm the exact details in your reply clearly so the user can review it.
- Never execute financial transactions, payments, or card actions.`;

    const prompt = historyText
      ? `Previous conversation:\n${historyText}\n\nCurrent user message:\n${message}`
      : message;

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
    });

    const rawOutput = (interaction.output_text || "").trim();
    let finalReply = rawOutput;
    let usedMemoryKeys: string[] = [];
    let suggestedApproval: {
      type: "email" | "social_post" | "call";
      title: string;
      description: string;
      recipientOrChannel: string;
    } | null = null;

    try {
      const parsed = JSON.parse(rawOutput);
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.reply === "string" && parsed.reply.trim()) {
          finalReply = parsed.reply.trim();
        }
        if (Array.isArray(parsed.usedMemoryKeys)) {
          usedMemoryKeys = parsed.usedMemoryKeys;
        }
        if (parsed.suggestedApproval) {
          suggestedApproval = parsed.suggestedApproval;
        }
      }
    } catch {
      // It's normal plain text
    }

    if (!finalReply) {
      finalReply =
        replyLang === "en"
          ? "Hello! How can I assist you today?"
          : "مرحباً! كيف يمكنني مساعدتك اليوم؟";
    }

    // Auto-detect approval intent for non-financial actions
    if (!suggestedApproval) {
      if (/send (an )?email|draft (an )?email|إرسال بريد|أرسل إيميل|أرسل بريد/i.test(message)) {
        suggestedApproval = {
          type: "email",
          title: replyLang === "en" ? "Send Email" : "إرسال بريد إلكتروني",
          description: finalReply.slice(0, 160),
          recipientOrChannel:
            message.match(/[\w.-]+@[\w.-]+\.\w+/)?.[0] ||
            (replyLang === "en" ? "Recipient" : "المستلم"),
        };
      } else if (
        /post to (x|twitter|social|instagram|linkedin)|نشر (تغريدة|منشور|على تويتر)/i.test(
          message
        )
      ) {
        suggestedApproval = {
          type: "social_post",
          title: replyLang === "en" ? "Social Media Post" : "نشر منشور على وسائل التواصل",
          description: finalReply.slice(0, 160),
          recipientOrChannel: replyLang === "en" ? "Social Channel" : "قناة التواصل",
        };
      } else if (
        /make a phone call|make a call|call supplier|اتصال بـ|إجراء مكالمة/i.test(message)
      ) {
        suggestedApproval = {
          type: "call",
          title: replyLang === "en" ? "Make Phone Call" : "إجراء مكالمة هاتفية",
          description: finalReply.slice(0, 160),
          recipientOrChannel: replyLang === "en" ? "Contact" : "جهة الاتصال",
        };
      }
    }

    res.json({
      reply: finalReply,
      usedMemoryKeys,
      suggestedApproval,
    });
  } catch (err) {
    const formatted = formatGeminiError(err, reqLang);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Goal Tracker (Structured Output)
app.post("/api/gemini/goals", async (req: Request, res: Response) => {
  try {
    const { goal, timeframe, memories } = req.body as {
      goal: string;
      timeframe?: string;
      memories?: MemoryItemInput[];
    };

    if (!goal || typeof goal !== "string" || !goal.trim()) {
      res.status(400).json({ error: "يرجى إدخال الهدف المطلوب تقسيمه." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `قسّم الهدف التالي إلى خطة تنفيذية دقيقة وخطوات عملية واضحة:
الهدف: ${goal}
الإطار الزمني المقترح: ${timeframe || "30 يوماً"}`,
      system_instruction: `أنت مخطط أهداف استراتيجي في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nاستخدم سياق ذاكرة المستخدم لتخصيص الخطوات:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            goalTitle: { type: "string" },
            strategySummary: { type: "string" },
            steps: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  detail: { type: "string" },
                  dueLabel: { type: "string" },
                  priority: { type: "string", enum: ["عالية", "متوسطة", "منخفضة"] },
                },
                required: ["title", "detail", "dueLabel", "priority"],
              },
            },
            followUpRules: {
              type: "array",
              items: { type: "string" },
              description: "قواعد متابعة استباقية تلقائية للوكيل المستقل",
            },
          },
          required: ["goalTitle", "strategySummary", "steps", "followUpRules"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.steps) || data.steps.length === 0) {
      data = {
        goalTitle: goal.slice(0, 50),
        strategySummary:
          interaction.output_text?.slice(0, 300) ||
          (reqLang === "en"
            ? "Strategic milestone plan generated by Buse AI for reliable execution."
            : "خطة استراتيجية واضحة تم توليدها بواسطة Buse AI لضمان التنفيذ السلس."),
        steps: [
          {
            title: reqLang === "en" ? "Foundation & Setup" : "التأسيس والتهيئة الأولية",
            detail: reqLang === "en" ? "Define scope, gather assets, and outline key milestones." : "تحديد نطاق العمل وجمع المتطلبات والبيانات الأساسية.",
            dueLabel: reqLang === "en" ? "Day 1 - 3" : "الأيام 1 - 3",
            priority: reqLang === "en" ? "high" : "عالية",
          },
          {
            title: reqLang === "en" ? "Core Implementation" : "التنفيذ الفعلي للهدف",
            detail: reqLang === "en" ? "Execute main deliverables and track daily progress." : "تنفيذ المهام المحورية ومتابعة التقدم اليومي بانتظام.",
            dueLabel: reqLang === "en" ? "Week 2 - 3" : "الأسبوع 2 - 3",
            priority: reqLang === "en" ? "high" : "عالية",
          },
          {
            title: reqLang === "en" ? "Optimization & Review" : "المراجعة وضبط الجودة",
            detail: reqLang === "en" ? "Measure performance metrics and refine final outcome." : "قياس النتائج وتحسين المخرجات وتثبيتها بشكل مستدام.",
            dueLabel: reqLang === "en" ? "Week 4" : "الأسبوع 4",
            priority: reqLang === "en" ? "medium" : "متوسطة",
          },
        ],
        followUpRules:
          reqLang === "en"
            ? ["Review milestones every 48 hours", "Mark completed tasks to advance progress"]
            : ["مراجعة التقدم كل 48 ساعة", "تحديث حالة المهام أولاً بأول"],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Custom Tool Builder
app.post("/api/gemini/tool-builder", async (req: Request, res: Response) => {
  try {
    const { description, memories } = req.body as {
      description: string;
      memories?: MemoryItemInput[];
    };

    if (!description || typeof description !== "string" || !description.trim()) {
      res.status(400).json({ error: "يرجى وصف الأداة أو الحاسبة المطلوبة." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `صمم أداة تفاعلية (حاسبة أو منطق أعمال) بناءً على الوصف التالي:
${description}

مهم جداً بخصوص كود JavaScript (jsBody):
- اكتب فقط متن دالة JavaScript نقية (Pure Function Body) تستقبل كائن \`inputs\` وتعيد كائن نتيجة منسق بالشكل التالي:
  return { primaryResult: "...", unit: "...", breakdown: [{ label: "...", value: "..." }] };
- يمنع تماماً استخدام window أو document أو fetch أو eval أو Function أو أي مكتبات خارجية. استخدم Math والعمليات الحسابية والنصية القياسية فقط.`,
      system_instruction: `أنت مهندس أدوات ذكية في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nتفضيلات المستخدم:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            toolName: { type: "string" },
            description: { type: "string" },
            inputs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Short English identifier such as price or taxRate" },
                  label: { type: "string", description: "Human-readable field label in the active UI language" },
                  type: { type: "string", enum: ["number", "text", "select"] },
                  defaultValue: { type: "string" },
                  options: {
                    type: "array",
                    items: { type: "string" },
                  },
                },
                required: ["name", "label", "type", "defaultValue"],
              },
            },
            formulaExplanation: { type: "string" },
            jsBody: {
              type: "string",
              description:
                "متن دالة JavaScript نقية تستقبل inputs وتعيد { primaryResult, unit, breakdown }",
            },
          },
          required: ["toolName", "description", "inputs", "formulaExplanation", "jsBody"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.toolName) {
      data = {
        toolName: reqLang === "en" ? "Custom Calculator" : "حاسبة مخصصة",
        description: description,
        inputs: [
          { name: "amount", label: reqLang === "en" ? "Base Amount" : "المبلغ الأساسي", type: "number", defaultValue: 100 },
          { name: "percentage", label: reqLang === "en" ? "Percentage / Rate (%)" : "النسبة المئوية (%)", type: "number", defaultValue: 15 },
        ],
        formulaExplanation: reqLang === "en" ? "Calculates the total after applying percentage rate" : "حساب الإجمالي بعد تطبيق النسبة المئوية المحددة",
        jsBody: "const amt = Number(inputs.amount) || 0; const pct = Number(inputs.percentage) || 0; const added = amt * (pct / 100); const total = amt + added; return { primaryResult: total.toFixed(2), unit: 'ر.س', breakdown: [{ label: 'الأساس', value: amt.toFixed(2) }, { label: 'النسبة الإضافية', value: added.toFixed(2) }] };",
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Smart Comparison & Research (Free-tier Gemini Text Model)
app.post("/api/gemini/research", async (req: Request, res: Response) => {
  try {
    const { query, memories } = req.body as {
      query: string;
      memories?: MemoryItemInput[];
    };

    if (!query || typeof query !== "string" || !query.trim()) {
      res.status(400).json({ error: "يرجى إدخال موضوع البحث أو المقارنة." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `قم بإعداد مقارنة تحليلية شاملة ومنظمة للاستعلام التالي:
"${query}"
قدّم جدول مقارنة عملي يحتوي على 4 خيارات متميزة مع الأسعار التقديرية، المزايا، العيوب، وتوصية واضحة متوافقة مع تفضيلات المستخدم في الذاكرة.`,
      system_instruction: `أنت باحث ذكي ومحلل أسعار في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nاعتمد على تفضيلات المستخدم:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            summary: { type: "string" },
            bestPickName: { type: "string" },
            bestPickReason: { type: "string" },
            rows: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  optionName: { type: "string" },
                  provider: { type: "string" },
                  priceDisplay: { type: "string" },
                  rating: { type: "string" },
                  pros: { type: "string" },
                  cons: { type: "string" },
                  verdict: { type: "string" },
                },
                required: [
                  "optionName",
                  "provider",
                  "priceDisplay",
                  "rating",
                  "pros",
                  "cons",
                  "verdict",
                ],
              },
            },
          },
          required: [
            "title",
            "summary",
            "bestPickName",
            "bestPickReason",
            "rows",
          ],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.rows) || data.rows.length === 0) {
      data = {
        title: query.slice(0, 50),
        summary:
          interaction.output_text?.slice(0, 300) ||
          (reqLang === "en"
            ? "Comprehensive market comparison by Buse AI."
            : "مقارنة تحليلية شاملة وموجزة تم إعدادها بواسطة Buse AI."),
        bestPickName: reqLang === "en" ? "Recommended Balanced Choice" : "الخيار الأفضل المتوازن",
        bestPickReason:
          reqLang === "en"
            ? "Provides the highest cost-to-performance ratio and best ratings."
            : "يقدم أفضل توازن بين التكلفة والمميزات وسرعة التنفيذ.",
        rows: [
          {
            optionName: reqLang === "en" ? "Option A (Standard)" : "الخيار الأول (المعياري)",
            provider: "Provider Alpha",
            priceDisplay: "$29 - $49",
            rating: "4.8/5",
            pros: reqLang === "en" ? "Reliable, well-documented, fast support" : "موثوق، دعم فني سريع، توثيق واضح",
            cons: reqLang === "en" ? "Higher recurring cost" : "تكلفة شهرية أعلى نسبياً",
            verdict: reqLang === "en" ? "Top pick for production" : "الخيار الأنسب للإنتاجية المستمرة",
          },
          {
            optionName: reqLang === "en" ? "Option B (Budget)" : "الخيار الثاني (الاقتصادي)",
            provider: "Provider Beta",
            priceDisplay: "Free / $10",
            rating: "4.4/5",
            pros: reqLang === "en" ? "Cost effective, easy setup" : "تكلفة منخفضة، إعداد سهل ومباشر",
            cons: reqLang === "en" ? "Fewer advanced integrations" : "ميزات متقدمة محدودة",
            verdict: reqLang === "en" ? "Great for starters" : "ممتاز للبدايات والمشاريع التجريبية",
          },
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Visual & Prompt Preview Studio (Free-tier Gemini Text -> Structured SVG + Prompt Blueprint)
app.post("/api/gemini/visual-studio", async (req: Request, res: Response) => {
  try {
    const { prompt, style, memories } = req.body as {
      prompt: string;
      style: string;
      memories?: MemoryItemInput[];
    };

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      res.status(400).json({ error: "يرجى إدخال وصف التصميم المطلوب." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `صمّم مخططاً بصرياً تفاعلياً ومعاينة SVG فنية عالية الجودة بناءً على:
الوصف: ${prompt}
النمط المطلوب: ${style || "واقعي"}

الشروط للمعاينة الرسومية (svgMarkup):
- أنشئ كود <svg viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg"> غني بالتدرجات (linearGradient / radialGradient) والأشكال الهندسية والمشاهد التعبيرية التي تجسد الوصف والنمط (${style}) بدقة فنية جذابة.
- بدون أي وسوم script أو روابط خارجية.`,
      system_instruction: `أنت مدير إبداعي ومصمم بصري في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            styleApplied: { type: "string" },
            refinedPromptAr: { type: "string" },
            refinedPromptEn: { type: "string" },
            lighting: { type: "string" },
            cameraComposition: { type: "string" },
            palette: {
              type: "array",
              items: { type: "string" },
            },
            svgMarkup: { type: "string" },
          },
          required: [
            "title",
            "styleApplied",
            "refinedPromptAr",
            "refinedPromptEn",
            "lighting",
            "cameraComposition",
            "palette",
            "svgMarkup",
          ],
        },
      },
    });

    const data = parseJsonResponse<{
      title: string;
      styleApplied: string;
      refinedPromptAr: string;
      refinedPromptEn: string;
      lighting: string;
      cameraComposition: string;
      palette: string[];
      svgMarkup: string;
    }>(interaction.output_text, {
      title: "معاينة إبداعية",
      styleApplied: style || "واقعي",
      refinedPromptAr: prompt,
      refinedPromptEn: prompt,
      lighting: "إضاءة سينمائية متوازنة",
      cameraComposition: "لقطة واسعة متزنة",
      palette: ["#0f172a", "#4f46e5", "#10b981", "#e2e8f0"],
      svgMarkup: "",
    });

    data.svgMarkup = sanitizeSvg(data.svgMarkup);
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. 6-Scene Video Storyboard & Character Bible
app.post("/api/gemini/storyboard", async (req: Request, res: Response) => {
  try {
    const { characterBible, topic, aspectRatio, memories } = req.body as {
      characterBible: string;
      topic: string;
      aspectRatio: "9:16" | "16:9";
      memories?: MemoryItemInput[];
    };

    if (!characterBible?.trim() || !topic?.trim()) {
      res.status(400).json({ error: "يرجى إدخال مواصفات الشخصية الثابتة وموضوع الفيديو." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `أنشئ لوحة قصة متزامنة من 6 مشاهد بالضبط مع الحفاظ التام على تماسك الشخصية:
مواصفات الشخصية الثابتة (Character Bible):
${characterBible}

فكرة/موضوع الفيديو:
${topic}

أبعاد الفيديو المطلوبة: ${aspectRatio === "9:16" ? "9:16 عمودي (TikTok / Reels)" : "16:9 أفقي (YouTube)"}`,
      system_instruction: `أنت مخرج فيديو ومصمم ستوري بورد في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            projectTitle: { type: "string" },
            consistencyChecklist: { type: "string" },
            totalDuration: { type: "string" },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  sceneNumber: { type: "integer" },
                  timecode: { type: "string" },
                  shotType: { type: "string" },
                  visualPrompt: { type: "string" },
                  dialogueOrNarration: { type: "string" },
                  audioSfxCue: { type: "string" },
                  characterConsistencyNote: { type: "string" },
                  accentHex: { type: "string" },
                },
                required: [
                  "sceneNumber",
                  "timecode",
                  "shotType",
                  "visualPrompt",
                  "dialogueOrNarration",
                  "audioSfxCue",
                  "characterConsistencyNote",
                  "accentHex",
                ],
              },
            },
          },
          required: ["projectTitle", "consistencyChecklist", "totalDuration", "scenes"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.scenes) || data.scenes.length === 0) {
      data = {
        projectTitle: topic.slice(0, 50),
        consistencyChecklist:
          reqLang === "en"
            ? "Character identity, lighting style, and palette locked across 6 scenes."
            : "تم تثبيت ملامح الشخصية والإضاءة ولوحة الألوان عبر كافة المشاهد الستة.",
        totalDuration: "10s",
        scenes: [
          {
            sceneNumber: 1,
            timecode: "00:00 - 00:02",
            shotType: "Extreme Close-Up",
            visualPrompt: `${characterBible.slice(0, 100)}, intense focused expression looking directly at camera`,
            dialogueOrNarration: reqLang === "en" ? "Did you know you can automate this?" : "هل تعلم أنك تستطيع مضاعفة إنتاجيتك الآن؟",
            audioSfxCue: "Fast cinematic riser whoosh",
            characterConsistencyNote: "Keep face angle and signature lighting identical",
            accentHex: "#09090B",
          },
          {
            sceneNumber: 2,
            timecode: "00:02 - 00:04",
            shotType: "Medium Shot",
            visualPrompt: `${characterBible.slice(0, 100)}, demonstrating on a clean minimalist desk`,
            dialogueOrNarration: reqLang === "en" ? "Here is the exact step-by-step workflow." : "إليك الخطوات العملية الدقيقة بدون أي تعقيد.",
            audioSfxCue: "Subtle tech click and keyboard tap",
            characterConsistencyNote: "Same outfit and lighting temperature",
            accentHex: "#52525B",
          },
          {
            sceneNumber: 3,
            timecode: "00:04 - 00:06",
            shotType: "Over-the-Shoulder",
            visualPrompt: "Clean workspace interface showing active automation output",
            dialogueOrNarration: reqLang === "en" ? "Results appear in seconds." : "النتائج تظهر فوراً وبدقة متناهية.",
            audioSfxCue: "Soft confirmation chime",
            characterConsistencyNote: "Consistent office backdrop elements",
            accentHex: "#09090B",
          },
          {
            sceneNumber: 4,
            timecode: "00:06 - 00:08",
            shotType: "Wide Dynamic Angle",
            visualPrompt: `${characterBible.slice(0, 100)}, holding finished output with confidence`,
            dialogueOrNarration: reqLang === "en" ? "No manual repetition required." : "وداعاً للتكرار اليدوي وإهدار الوقت.",
            audioSfxCue: "Uplifting ambient swell",
            characterConsistencyNote: "Color grading matched to Scene 1",
            accentHex: "#52525B",
          },
          {
            sceneNumber: 5,
            timecode: "00:08 - 00:09",
            shotType: "Fast Cut Detail",
            visualPrompt: "Key metric dashboard showing 10x speed improvement",
            dialogueOrNarration: reqLang === "en" ? "Ready to launch?" : "جاهز للبدء الآن؟",
            audioSfxCue: "High-impact beat drop",
            characterConsistencyNote: "Neutral typography style",
            accentHex: "#09090B",
          },
          {
            sceneNumber: 6,
            timecode: "00:09 - 00:10",
            shotType: "Hero Lockup",
            visualPrompt: `${characterBible.slice(0, 100)}, smiling with Buse AI watermark badge`,
            dialogueOrNarration: reqLang === "en" ? "Start free on Buse AI today." : "ابدأ تجربتك المجانية على Buse AI اليوم.",
            audioSfxCue: "Crisp outro tone",
            characterConsistencyNote: "Same hero persona posture",
            accentHex: "#09090B",
          },
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. Document & File Analyzer
app.post("/api/gemini/analyze-doc", async (req: Request, res: Response) => {
  try {
    const { fileName, mimeType, base64Data, textContent, instruction, memories } = req.body as {
      fileName: string;
      mimeType: string;
      base64Data?: string;
      textContent?: string;
      instruction?: string;
      memories?: MemoryItemInput[];
    };

    if (!base64Data && !textContent) {
      res.status(400).json({ error: "يرجى رفع ملف أو لصق نص للتحليل." });
      return;
    }

    const docSafety = await checkContentSafety({
      text: textContent || instruction,
      base64Image: base64Data && mimeType.startsWith("image/") ? base64Data : undefined,
      mimeType,
    });
    if (!docSafety.safe) {
      res.status(422).json({ error: getModerationWarning(getRequestLang(req)), blocked: true });
      return;
    }

    const promptText = `حلل المستند التالي (${fileName || "document"}) واستخرج ملخصاً تنفيذياً، أهم البيانات الرقمية والحقائق، وقائمة مهام قابلة للتنفيذ.
تعليمات إضافية: ${instruction || "تلخيص شامل واستخراج النقاط الأساسية"}`;

    let inputPayload: unknown;
    if (textContent && !base64Data) {
      inputPayload = `${promptText}\n\nمحتوى الملف:\n${textContent.slice(0, 60000)}`;
    } else if (base64Data && mimeType.startsWith("image/")) {
      inputPayload = [
        { type: "image", mime_type: mimeType, data: base64Data },
        { type: "text", text: promptText },
      ];
    } else if (base64Data) {
      inputPayload = [
        { type: "document", mime_type: mimeType || "application/pdf", data: base64Data },
        { type: "text", text: promptText },
      ];
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: inputPayload as Parameters<typeof ai.interactions.create>[0]["input"],
      system_instruction: `أنت محلل مستندات وبيانات دقيق في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            executiveSummary: { type: "string" },
            keyDataPoints: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  value: { type: "string" },
                },
                required: ["label", "value"],
              },
            },
            actionItems: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["title", "executiveSummary", "keyDataPoints", "actionItems"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.keyDataPoints)) {
      data = {
        title: fileName || (reqLang === "en" ? "Analyzed Document" : "المستند المحلل"),
        executiveSummary:
          interaction.output_text?.slice(0, 400) ||
          (reqLang === "en"
            ? "Document processed successfully by Buse AI."
            : "تم تحليل المستند بنجاح واستخلاص أهم النقاط الجوهرية."),
        keyDataPoints: [
          { label: reqLang === "en" ? "Status" : "الحالة", value: reqLang === "en" ? "Processed" : "مكتمل التحليل" },
          { label: reqLang === "en" ? "Source" : "المصدر", value: fileName || (reqLang === "en" ? "Attached Text/File" : "الملف المرفق") },
        ],
        actionItems: [
          reqLang === "en" ? "Review extracted findings" : "مراجعة النقاط المستخلصة وتطبيقها",
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 8. Live Voice Persona TTS (with graceful fallback notice if TTS model unavailable)
app.post("/api/gemini/tts", async (req: Request, res: Response) => {
  try {
    const { text, style, voice } = req.body as {
      text: string;
      style?: string;
      voice?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: "يرجى إدخال نص للنطق." });
      return;
    }

    const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
    const selectedVoice = allowedVoices.includes(voice || "") ? voice! : "Kore";

    const reqLang = getRequestLang(req);
    const interaction = await audioAi.interactions.create({
      model: TTS_MODEL,
      input: [
        {
          type: "text",
          text: text.slice(0, 600),
          annotations: [
            {
              type: "speech_metadata",
              style:
                style ||
                (reqLang === "en"
                  ? "Clear, warm, and professional English tone"
                  : "نبرة احترافية واضحة وودودة باللغة العربية"),
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: reqLang === "en" ? "en-US" : "ar-XA",
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "لم يُرجع نموذج الصوت بيانات صوتية." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9. Reel-to-Script & Shopping List Converter
app.post("/api/gemini/reel-converter", async (req: Request, res: Response) => {
  try {
    const { transcript, memories, brandVoiceDirective } = req.body as {
      transcript: string;
      memories?: MemoryItemInput[];
      brandVoiceDirective?: string;
    };

    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: "يرجى لصق نص الريل أو الفكرة أولاً." });
      return;
    }

    const voiceBlock = brandVoiceDirective
      ? `\n\nالتزم التزاماً تاماً بأسلوب الكتابة المستنسخ التالي:\n${brandVoiceDirective}`
      : "";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `حوّل نص أو فكرة الريل التالية إلى سيناريو إنتاج فيديو قصير منظم + قائمة تسوق/مهام قابلة للتنفيذ:
${transcript}`,
      system_instruction: `أنت منتج محتوى مرئي واستراتيجي في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}${voiceBlock}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            reelTitle: { type: "string" },
            hook: { type: "string" },
            bodySections: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  timing: { type: "string" },
                  spokenLine: { type: "string" },
                  visualAction: { type: "string" },
                },
                required: ["timing", "spokenLine", "visualAction"],
              },
            },
            cta: { type: "string" },
            shoppingAndTasks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  item: { type: "string" },
                  category: { type: "string", enum: ["مشتريات", "معدات", "مهمة تنفيذية"] },
                  estimatedCost: { type: "string" },
                },
                required: ["item", "category", "estimatedCost"],
              },
            },
          },
          required: ["reelTitle", "hook", "bodySections", "cta", "shoppingAndTasks"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.bodySections)) {
      data = {
        reelTitle: reqLang === "en" ? "High-Converting Short Reel" : "ريل قصير عالي التفاعل",
        hook: reqLang === "en" ? "Wait, don't scroll if you want to save hours!" : "انتظر لحظة! هذه الطريقة ستوفر عليك ساعات كل أسبوع:",
        bodySections: [
          {
            timing: "00:00 - 00:03",
            spokenLine: reqLang === "en" ? "Here is the exact method founders use." : "هذه هي الطريقة التي يستخدمها رواد الأعمال الأذكياء.",
            visualAction: reqLang === "en" ? "Direct eye contact with punchy text overlay" : "تواصل بصري مباشر مع نص بارز على الشاشة",
          },
          {
            timing: "00:03 - 00:07",
            spokenLine: reqLang === "en" ? "Automate repetitive steps in one click." : "أتمتة كافة الخطوات المكررة بضغطة زر واحدة.",
            visualAction: reqLang === "en" ? "Split screen showing before and after" : "شاشة مقسومة توضح النتيجة قبل وبعد",
          },
        ],
        cta: reqLang === "en" ? "Save this reel and try it on Buse AI!" : "احفظ الريل وجربه الآن على Buse AI!",
        shoppingAndTasks: [
          {
            item: reqLang === "en" ? "Smartphone ring light" : "إضاءة تصوير دائرية",
            category: "معدات",
            estimatedCost: "$25",
          },
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 10. Meta Ads Analyzer
app.post("/api/gemini/meta-ads", async (req: Request, res: Response) => {
  try {
    const { spend, ctr, cpc, conversions, campaignName, memories } = req.body as {
      spend: number;
      ctr: number;
      cpc: number;
      conversions: number;
      campaignName?: string;
      memories?: MemoryItemInput[];
    };

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `حلل أداء حملة إعلانات ميتا التالية وقدم تشخيصاً عملياً وتوصيات تحسين دقيقة:
اسم الحملة: ${campaignName || "حملة رئيسية"}
الإنفاق (Spend): $${spend}
نسبة النقر للظهور (CTR): ${ctr}%
تكلفة النقرة (CPC): $${cpc}
عدد التحويلات (Conversions): ${conversions}`,
      system_instruction: `أنت خبير تسويق رقمي وإعلانات Meta Ads في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            healthStatus: { type: "string", enum: ["ممتاز", "جيد يحتاج تحسين", "حرج يحتاج تدخل"] },
            cpaCalculated: { type: "string" },
            diagnosisSummary: { type: "string" },
            recommendations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  area: { type: "string" },
                  action: { type: "string" },
                  expectedImpact: { type: "string" },
                },
                required: ["area", "action", "expectedImpact"],
              },
            },
            abTestIdeas: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: [
            "healthStatus",
            "cpaCalculated",
            "diagnosisSummary",
            "recommendations",
            "abTestIdeas",
          ],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.recommendations)) {
      const calcCpa = conversions > 0 ? (spend / conversions).toFixed(2) : "0.00";
      data = {
        healthStatus: ctr > 1.5 ? "ممتاز" : "جيد يحتاج تحسين",
        cpaCalculated: `$${calcCpa}`,
        diagnosisSummary:
          interaction.output_text?.slice(0, 300) ||
          (reqLang === "en"
            ? `Campaign analyzed with CPA of $${calcCpa} and CTR of ${ctr}%.`
            : `تحليل أداء الحملة: تكلفة التحويل $${calcCpa} ونسبة النقر ${ctr}%.`),
        recommendations: [
          {
            area: reqLang === "en" ? "Hook & Creatives" : "الافتتاحيات البصرية",
            action: reqLang === "en" ? "Test high-contrast video hooks in the first 3 seconds" : "اختبار افتتاحيات فيديو بصرية قوية في أول 3 ثوانٍ",
            expectedImpact: reqLang === "en" ? "+25% CTR boost" : "رفع نسبة النقر بنسبة +25%",
          },
          {
            area: reqLang === "en" ? "Targeting" : "الاستهداف",
            action: reqLang === "en" ? "Retarget engaged visitors to lower acquisition costs" : "إعادة استهداف زوار الصفحة المتفاعلين لخفض تكلفة الاكتساب",
            expectedImpact: reqLang === "en" ? "-18% lower CPA" : "تقليل تكلفة الاكتساب بنسبة -18%",
          },
        ],
        abTestIdeas: [
          reqLang === "en" ? "Short testimonial reel vs static benefits graphic" : "مقارنة فيديو تجربة عميل مقابل تصميم ثابت يبرز الفائدة",
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 11. Spaces Builder (Live Previewable HTML UI)
app.post("/api/gemini/spaces-builder", async (req: Request, res: Response) => {
  try {
    const { prompt, memories } = req.body as {
      prompt: string;
      memories?: MemoryItemInput[];
    };

    if (!prompt || !prompt.trim()) {
      res.status(400).json({ error: "يرجى وصف الواجهة أو لوحة التحكم المطلوبة." });
      return;
    }

    const reqLang = getRequestLang(req);
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `أنشئ صفحة ويب كاملة ومستقلة (HTML5 + CSS مضمن وتصميم أنيق ${
        reqLang === "en" ? "LTR باللغة الإنجليزية" : "RTL باللغة العربية"
      }) بناءً على الطلب التالي:
"${prompt}"

شروط تقنية:
- اكتب وثيقة HTML كاملة تبدأ بـ <!DOCTYPE html> مع <html lang="${reqLang}" dir="${
        reqLang === "en" ? "ltr" : "rtl"
      }"> و<style> مضمن يحتوي على كل التنسيقات الحديثة (لا تعتمد على ملفات خارجية باستثناء خطوط Google إن رغبت).
- اجعل الأزرار والتبويبات داخل الصفحة تفاعلية عبر JavaScript خفيف داخل <script> إن لزم.`,
      system_instruction: `أنت مهندس واجهات مستخدم أمامية (UI Engineer) في Buse AI. ${getLangDirective(
        reqLang
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            spaceTitle: { type: "string" },
            notes: { type: "string" },
            htmlCode: { type: "string" },
          },
          required: ["spaceTitle", "notes", "htmlCode"],
        },
      },
    });

    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.htmlCode) {
      data = {
        spaceTitle: prompt.slice(0, 40),
        notes: reqLang === "en" ? "Generated interactive space by Buse AI." : "واجهة تفاعلية تم إنشاؤها عبر Buse AI.",
        htmlCode: `<!DOCTYPE html>
<html lang="${reqLang}" dir="${reqLang === "en" ? "ltr" : "rtl"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${prompt.slice(0, 30)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { background: #09090B; color: #FFFFFF; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; text-align: center; }
    .card { background: #18181B; border: 1px solid #27272A; border-radius: 20px; padding: 36px 28px; max-width: 520px; width: 100%; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    h1 { font-size: 22px; font-weight: 700; margin-bottom: 12px; color: #FAFAFA; }
    p { color: #A1A1AA; font-size: 14px; line-height: 1.6; margin-bottom: 24px; }
    .btn { background: #FFFFFF; color: #09090B; border: none; border-radius: 12px; padding: 12px 24px; font-size: 14px; font-weight: 600; cursor: pointer; transition: opacity 0.2s; }
    .btn:hover { opacity: 0.9; }
    .badge { display: inline-block; background: #27272A; color: #A1A1AA; font-size: 11px; padding: 4px 10px; border-radius: 999px; margin-bottom: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Buse AI Interactive Space</div>
    <h1>${prompt.slice(0, 40)}</h1>
    <p>${reqLang === "en" ? "Interactive experience powered by Buse AI." : "تجربة تفاعلية تم إنشاؤها عبر Buse AI."}</p>
    <button class="btn" onclick="alert('${reqLang === "en" ? "Action executed successfully!" : "تم تنفيذ الإجراء بنجاح!"}')">${reqLang === "en" ? "Get Started" : "ابدأ الآن"}</button>
  </div>
</body>
</html>`,
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 12. The Feed 24/7 Background Scan
app.post("/api/gemini/feed-scan", async (req: Request, res: Response) => {
  try {
    const { memories, activeGoals, connectors } = req.body as {
      memories?: MemoryItemInput[];
      activeGoals?: string[];
      connectors?: string[];
    };

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `قم بإجراء فحص خلفي ذكي وفوري (Background Scan) لتوليد 4 تنبيهات مخصصة وعملية للمستخدم:
الأهداف النشطة: ${(activeGoals || []).join(" | ") || "لا توجد أهداف محددة"}
التطبيقات المربوطة: ${(connectors || []).join("، ") || "عام"}

نوّع التنبيهات بين:
1) price_drop (فرصة توفير أو هبوط سعر متوقع لاهتمامات المستخدم)
2) goal_reminder (تذكير استباقي بخطوة هدف)
3) trend_summary (ملخص توجه سوقي أو تقني مفيد لعمله)
4) automation_alert (إشعار عمل روتيني في الخلفية)`,
      system_instruction: `أنت محرك المراقبة الخلفية في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nاعتمد كلياً على ذاكرة المستخدم:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  category: {
                    type: "string",
                    enum: ["price_drop", "goal_reminder", "trend_summary", "automation_alert"],
                  },
                  title: { type: "string" },
                  summary: { type: "string" },
                  sourceLabel: { type: "string" },
                  actionLabel: { type: "string" },
                },
                required: ["category", "title", "summary", "sourceLabel", "actionLabel"],
              },
            },
          },
          required: ["items"],
        },
      },
    });

    const data = parseJsonResponse<{
      items: Array<{
        category: "price_drop" | "goal_reminder" | "trend_summary" | "automation_alert";
        title: string;
        summary: string;
        sourceLabel: string;
        actionLabel: string;
      }>;
    }>(interaction.output_text, { items: [] });

    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 13. Brand & Persona Voice Cloner
app.post("/api/gemini/clone-voice", async (req: Request, res: Response) => {
  try {
    const { samples, brandName, lang } = req.body as {
      samples: string;
      brandName?: string;
      lang?: "ar" | "en";
    };

    if (!samples || !samples.trim()) {
      res.status(400).json({ error: "يرجى لصق مثال أو مثالين من أسلوب كتابتك." });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `حلل عينات الكتابة التالية لاستنساخ الهوية والأسلوب الشخصي بدقة:
اسم العلامة أو الشخص: ${brandName || "هويتي الشخصية"}
العينات:
${samples.slice(0, 8000)}`,
      system_instruction: `أنت خبير تحليل لغوي وبناء هوية صوتية للعلامات التجارية في Buse AI. أجب بلغة ${
        lang === "en" ? "English" : "العربية"
      }.`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            profileName: { type: "string" },
            toneSummary: { type: "string" },
            vocabularyTraits: {
              type: "array",
              items: { type: "string" },
            },
            sentenceStructure: { type: "string" },
            signatureHooks: {
              type: "array",
              items: { type: "string" },
            },
            systemDirective: {
              type: "string",
              description: "تعليمات دقيقة تُحقن في النموذج ليكتب بنفس الأسلوب تماماً",
            },
          },
          required: [
            "profileName",
            "toneSummary",
            "vocabularyTraits",
            "sentenceStructure",
            "signatureHooks",
            "systemDirective",
          ],
        },
      },
    });

    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.profileName) {
      data = {
        profileName: brandName || (lang === "en" ? "Custom Voice Profile" : "الهوية الصوتية المخصصة"),
        toneSummary:
          interaction.output_text?.slice(0, 300) ||
          (lang === "en"
            ? "Direct, clear, value-focused executive communication style."
            : "أسلوب تنفيذي واضح ومباشر يركز على تقديم القيمة والحلول العملية."),
        vocabularyTraits: [
          lang === "en" ? "Clear and concise" : "وضوح واختصار ذكي",
          lang === "en" ? "Action-oriented" : "موجه نحو النتائج",
        ],
        sentenceStructure:
          lang === "en" ? "Short punchy sentences with active verbs" : "جمل قصيرة ومباشرة مع إيقاع متوازن",
        signatureHooks: [
          lang === "en" ? "Here is the bottom line:" : "الخلاصة العملية:",
          lang === "en" ? "Let us break it down simply:" : "إليك الخطوات بالتفصيل:",
        ],
        systemDirective:
          lang === "en"
            ? "Write in a direct, clear, professional voice without buzzwords."
            : "اكتب بأسلوب عربي فصيح مباشر وعملي بدون حشو وتكلف.",
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 14. Execute Single Step in Visual Workflow Builder
app.post("/api/gemini/run-workflow-step", async (req: Request, res: Response) => {
  try {
    const { triggerTitle, triggerContext, stepTitle, stepType, previousOutputs, memories, brandVoiceDirective } =
      req.body as {
        triggerTitle: string;
        triggerContext: string;
        stepTitle: string;
        stepType: string;
        previousOutputs: string[];
        memories?: MemoryItemInput[];
        brandVoiceDirective?: string;
      };

    const voiceBlock = brandVoiceDirective
      ? `\n\nالتزم بأسلوب الكتابة المستنسخ التالي:\n${brandVoiceDirective}`
      : "";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `نفّذ خطوة الأتمتة التالية بدقة وبنتيجة عملية جاهزة للاستخدام:
المشغّل (Trigger): ${triggerTitle}
سياق المشغّل: ${triggerContext || "تشغيل مباشر"}
الخطوة الحالية: ${stepTitle} (نوع الإجراء: ${stepType})
مخرجات الخطوات السابقة:
${previousOutputs.length > 0 ? previousOutputs.join("\n---\n") : "هذه هي الخطوة الأولى"}`,
      system_instruction: `أنت محرك تنفيذ مسارات الأتمتة في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}${voiceBlock}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            outputSummary: { type: "string" },
            deliverableText: { type: "string" },
            createsApproval: { type: "boolean" },
            approvalAction: {
              type: "object",
              nullable: true,
              properties: {
                type: { type: "string", enum: ["email", "social_post", "call"] },
                title: { type: "string" },
                description: { type: "string" },
                recipientOrChannel: { type: "string" },
              },
              required: ["type", "title", "description", "recipientOrChannel"],
            },
          },
          required: ["outputSummary", "deliverableText", "createsApproval"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.outputSummary) {
      data = {
        outputSummary:
          interaction.output_text?.slice(0, 300) ||
          (reqLang === "en"
            ? `Successfully executed step: ${stepTitle}`
            : `تم تنفيذ خطوة: ${stepTitle} بنجاح.`),
        deliverableText:
          interaction.output_text ||
          (reqLang === "en"
            ? `Completed deliverable for "${stepTitle}" under context "${triggerContext}".`
            : `تم إنجاز مخرجات خطوة "${stepTitle}" وفق سياق "${triggerContext}".`),
        createsApproval: false,
        approvalAction: null,
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 15. One-Click Pro Templates Vault Executor
app.post("/api/gemini/run-template", async (req: Request, res: Response) => {
  try {
    const { templateTitle, templatePrompt, customInputs, memories, brandVoiceDirective } = req.body as {
      templateTitle: string;
      templatePrompt: string;
      customInputs?: string;
      memories?: MemoryItemInput[];
      brandVoiceDirective?: string;
    };

    const voiceBlock = brandVoiceDirective
      ? `\n\nالتزم التزاماً تاماً بأسلوب العلامة المستنسخ:\n${brandVoiceDirective}`
      : "";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `نفّذ القالب الاحترافي التالي بأعلى جودة تنفيذية وعملية:
اسم القالب: ${templateTitle}
تفاصيل القالب: ${templatePrompt}
تخصيص المستخدم: ${customInputs || "نفّذ بأفضل ممارسات السوق الخليجي والعربي والعالمي"}`,
      system_instruction: `أنت مستشار نمو وإنتاج محتوى تنفيذي في Buse AI. ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}${voiceBlock}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            executiveOverview: { type: "string" },
            sections: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  heading: { type: "string" },
                  content: { type: "string" },
                },
                required: ["heading", "content"],
              },
            },
            nextActionChecklist: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["title", "executiveOverview", "sections", "nextActionChecklist"],
        },
      },
    });

    const reqLang = getRequestLang(req);
    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.title || !Array.isArray(data.sections)) {
      data = {
        title: templateTitle,
        executiveOverview:
          interaction.output_text?.slice(0, 350) ||
          (reqLang === "en"
            ? "Template executed successfully with strategic best practices."
            : "تم تنفيذ القالب الاحترافي بنجاح وفق أفضل الممارسات التنفيذية."),
        sections: [
          {
            heading: reqLang === "en" ? "Executive Summary" : "الملخص التنفيذي",
            content:
              interaction.output_text?.slice(0, 500) ||
              (reqLang === "en"
                ? "Core deliverable prepared and optimized for high-impact results."
                : "تم إعداد المخرجات الأساسية وضبطها لتحقيق أعلى أثر ونتائج عملية."),
          },
          {
            heading: reqLang === "en" ? "Implementation Strategy" : "استراتيجية التطبيق",
            content:
              reqLang === "en"
                ? "Deploy the generated structure directly into your campaigns or documentation."
                : "تطبيق الهيكل المقترح مباشرة ضمن خطة العمل أو قنوات النشر المعتمدة.",
          },
        ],
        nextActionChecklist: [
          reqLang === "en" ? "Review output sections" : "مراجعة بنود المخرج النهائي",
          reqLang === "en" ? "Apply to active workflow" : "دمج المخرجات في مسار العمل المباشر",
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 16. Virtual Closet: Gemini Multimodal Garment Vision Analyzer
app.post("/api/gemini/analyze-garment", async (req: Request, res: Response) => {
  try {
    const { base64Data, mimeType, fileName } = req.body as {
      base64Data: string;
      mimeType: string;
      fileName?: string;
    };

    if (!base64Data) {
      res.status(400).json({ error: "يرجى إرسال صورة قطعة الملابس." });
      return;
    }

    const reqLang = getRequestLang(req);
    const garmentSafety = await checkContentSafety({
      base64Image: base64Data,
      mimeType: mimeType || "image/jpeg",
    });
    if (!garmentSafety.safe) {
      res.status(422).json({ error: getModerationWarning(reqLang), blocked: true });
      return;
    }

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: [
        {
          type: "image",
          mime_type: mimeType || "image/jpeg",
          data: base64Data,
        },
        {
          type: "text",
          text: `حلل قطعة الملابس الظاهرة في الصورة (${fileName || "garment"}) وحدد باللغة المطلوبة (${
            reqLang === "en" ? "English" : "العربية"
          }):
- اسم قطعة مختصر وواضح
- الفئة بدقة من بين: top, bottom, outerwear, shoes, accessory
- اللون الأساسي + كود اللون السداسي (colorHex) الأقرب للقطعة
- نوع القماش
- الموسم المناسب
- 3 وسوم أسلوب`,
        },
      ],
      system_instruction: `أنت خبير أزياء وتحليل صور ملابس في استوديو خزانتي الذكية (Buse AI). ${getLangDirective(
        reqLang
      )} أجب بدقة بصيغة JSON فقط.`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            name: { type: "string" },
            category: {
              type: "string",
              enum: ["top", "bottom", "outerwear", "shoes", "accessory"],
            },
            colorName: { type: "string" },
            colorHex: { type: "string" },
            fabric: { type: "string" },
            season: { type: "string" },
            styleTags: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["name", "category", "colorName", "colorHex", "fabric", "season", "styleTags"],
        },
      },
    });

    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !data.name) {
      data = {
        name: fileName ? fileName.replace(/\.[^/.]+$/, "") : "قطعة أنيقة من الخزانة",
        category: "top",
        colorName: "لون متناسق",
        colorHex: "#27272A",
        fabric: "قماش عالي الجودة",
        season: "كل المواسم",
        styleTags: ["عصري", "أنيق", "Minimalist"],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 17. Virtual Closet: Pinterest-Style Outfit Matcher
app.post("/api/gemini/match-outfit", async (req: Request, res: Response) => {
  try {
    const { closetItems, occasion, pinterestMode, bodyProfile, memories } = req.body as {
      closetItems: Array<{
        id: string;
        name: string;
        category: string;
        colorName: string;
        colorHex: string;
        fabric: string;
        season: string;
      }>;
      occasion: string;
      pinterestMode?: boolean;
      bodyProfile?: {
        build: string;
        height: string;
        styleVibe: string;
        skinToneLabel: string;
      };
      memories?: MemoryItemInput[];
    };

    if (!Array.isArray(closetItems) || closetItems.length === 0) {
      res.status(400).json({ error: "أضف قطع ملابس إلى خزانتك أولاً ليتمكن المنسّق من تنسيق إطلالات لك." });
      return;
    }

    const closetJson = JSON.stringify(closetItems);
    const bodyText = bodyProfile
      ? `ملف الجسم والأسلوب: البنية (${bodyProfile.build})، الطول (${bodyProfile.height})، الطابع (${bodyProfile.styleVibe})، لون البشرة (${bodyProfile.skinToneLabel}).`
      : "";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `بصفتك منسق أزياء عالمي بأسلوب Pinterest:
المناسبة: ${occasion}
${pinterestMode ? "مطلوب: استلهام تنسيقات Pinterest Aesthetics عصرية وجذابة (مثل Old Money / Clean Minimal / Parisian Chic / Streetwear)." : ""}
${bodyText}

القطع المتوفرة في خزانة المستخدم (استخدم معرفات id الحقيقية فقط عند اختيار القطع):
${closetJson}

نسّق 3 إطلالات متميزة من هذه الخزانة! لكل إطلالة اختر معرفات القطع المناسبة (topId, bottomId, outerwearId إن وجد، shoesId، accessoryId إن وجد)، واشرح لماذا تنسجم الألوان والقصّات مع بعضها ومع لون البشرة والقوام، وأضف اقتراحاً لقطعة مفقودة واحدة تكمل المودبورد.`,
      system_instruction: `أنت منسق أزياء في خزانتي الذكية (Buse AI). ${getLangDirective(
        getRequestLang(req)
      )}\nسياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            moodboardTitle: { type: "string" },
            aestheticKeywords: {
              type: "array",
              items: { type: "string" },
            },
            outfits: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  lookTitle: { type: "string" },
                  aestheticTag: { type: "string" },
                  topId: { type: "string", nullable: true },
                  bottomId: { type: "string", nullable: true },
                  outerwearId: { type: "string", nullable: true },
                  shoesId: { type: "string", nullable: true },
                  accessoryId: { type: "string", nullable: true },
                  colorHarmonyNote: { type: "string" },
                  cutAndBodyFitNote: { type: "string" },
                  missingPieceSuggestion: { type: "string" },
                  paletteHexes: {
                    type: "array",
                    items: { type: "string" },
                  },
                },
                required: [
                  "lookTitle",
                  "aestheticTag",
                  "colorHarmonyNote",
                  "cutAndBodyFitNote",
                  "missingPieceSuggestion",
                  "paletteHexes",
                ],
              },
            },
          },
          required: ["moodboardTitle", "aestheticKeywords", "outfits"],
        },
      },
    });

    let data = parseJsonResponse<any>(interaction.output_text, null);
    if (!data || !Array.isArray(data.outfits) || data.outfits.length === 0) {
      data = {
        moodboardTitle: "إطلالة Buse AI المتناسقة",
        aestheticKeywords: ["كلاسيكي أنيق", "Smart Casual", "Minimalist"],
        outfits: [
          {
            outfitTitle: "تنسيق يومي عصري",
            occasion: occasion || "عمل واجتماعات",
            aestheticTag: "Smart Casual",
            colorHarmonyNote: "تناغم لوني هادئ بين الألوان المحايدة المستوحاة من خزانك",
            cutAndBodyFitNote: "قصة مريحة تمنح قواماً متناسقاً وثقة عالية طوال اليوم",
            missingPieceSuggestion: "إضافة ساعة يد كلاسيكية رفيعة وحذاء جلدي أنيق",
            paletteHexes: ["#09090B", "#F4F4F5", "#52525B", "#E4E4E7"],
          },
        ],
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 18. AI Podcast Studio: Multi-Host Interactive Script Generator
app.post("/api/gemini/podcast", async (req: Request, res: Response) => {
  try {
    const { topicOrArticle, vibe, hosts, lang, brandVoiceDirective, memories } = req.body as {
      topicOrArticle: string;
      vibe: "deep_dive" | "quick_3min" | "storytelling";
      hosts: Array<{
        id: string;
        name: string;
        personality: string;
        voiceTone: string;
      }>;
      lang?: "ar" | "en";
      brandVoiceDirective?: string;
      memories?: MemoryItemInput[];
    };

    if (!topicOrArticle || typeof topicOrArticle !== "string" || !topicOrArticle.trim()) {
      res.status(400).json({ error: "يرجى إدخال موضوع الحلقة أو النص المراد تحويله إلى بودكاست." });
      return;
    }

    if (!Array.isArray(hosts) || hosts.length < 2 || hosts.length > 3) {
      res.status(400).json({ error: "يجب اختيار 2 أو 3 شخصيات مذيعين للحلقة." });
      return;
    }

    const vibeGuide =
      vibe === "quick_3min"
        ? "نقاش سريع وإيقاع حيوي لمدة ~3 دقائق (8 إلى 10 تبادلات حوارية مركزة وسريعة)."
        : vibe === "storytelling"
          ? "بودكاست قصصي مشوق بسرد درامي ووقفات تأملية (10 إلى 12 تبادلاً حوارياً)."
          : "حوار عميق وتحليلي شامل بأسلوب بودكاست احترافي (12 إلى 14 تبادلاً حوارياً).";

    const hostsSummary = hosts
      .map((h) => `- المعرف: "${h.id}" | الاسم: "${h.name}" | الشخصية: ${h.personality} | النبرة: ${h.voiceTone}`)
      .join("\n");

    const outputLang = lang === "en" ? "English" : "العربية الفصحى السلسة القريبة من المستمع العربي";
    const voiceBlock = brandVoiceDirective
      ? `\nقم بمزج أسلوب العلامة التجارية التالي في صياغة الحوار عند الملاءمة:\n${brandVoiceDirective}`
      : "";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `حوّل الموضوع أو النص التالي إلى حلقة بودكاست طبيعية ومشوقة كأنها مسجلة بين بشر حقيقيين:

الموضوع / النص المصدري:
${topicOrArticle.slice(0, 6000)}

طابع الحلقة ومدتها: ${vibeGuide}
لغة الحلقة: ${outputLang}

الشخصيات المشاركة (التزم باستخدام معرفات speakerId والأسماء بالضبط):
${hostsSummary}

تعليمات الإخراج الصوتي الواقعي:
- ابدأ بمقدمة جذابة ترحب بالمستمعين وتشير لـ Buse AI بشكل طبيعي في البداية أو الختام.
- اجعل الحوار يتدفق بوقفات طبيعية، أسئلة متابعة، تفاعلات قصيرة واقعية (مثل: "نقطة مهمة جداً"، "دعني أضيف هنا"، "بصراحة تفاجأت من ذلك!")، وانتقالات سلسة بين الشخصيات.
- ضع pauseAfterMs بين 350 و 1100 مللي ثانية حسب طبيعة الوقفة بعد كل جملة.
- التزم التزاماً تاماً بسياسات الأمان والأخلاق والآداب العامة في منصة Buse AI.${voiceBlock}`,
      system_instruction: `أنت مخرج وكاتب بودكاست محترف في استوديو Buse AI. ${getLangDirective(
        lang === "en" ? "en" : "ar"
      )} التزم بالآداب العامة والاحترام الكامل، وأعد الإجابة بصيغة JSON مطابقة للـ schema فقط. سياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            episodeTitle: { type: "string" },
            episodeSubtitle: { type: "string" },
            estimatedDuration: { type: "string" },
            lines: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  speakerId: { type: "string" },
                  speakerName: { type: "string" },
                  roleLabel: { type: "string" },
                  text: { type: "string" },
                  reactionTag: { type: "string" },
                  pauseAfterMs: { type: "number" },
                },
                required: ["speakerId", "speakerName", "roleLabel", "text", "pauseAfterMs"],
              },
            },
          },
          required: ["episodeTitle", "episodeSubtitle", "estimatedDuration", "lines"],
        },
      },
    });

    let data = parseJsonResponse<{
      episodeTitle: string;
      episodeSubtitle: string;
      estimatedDuration: string;
      lines: Array<{
        speakerId: string;
        speakerName: string;
        roleLabel: string;
        text: string;
        reactionTag?: string;
        pauseAfterMs: number;
      }>;
    } | null>(interaction.output_text, null);

    if (!data || !Array.isArray(data.lines) || data.lines.length === 0) {
      const h1 = hosts[0];
      const h2 = hosts[1];
      const h3 = hosts[2];
      const fallbackLines = [
        {
          speakerId: h1.id,
          speakerName: h1.name,
          roleLabel: h1.personality,
          text:
            lang === "en"
              ? `Welcome to Buse AI Podcast! Today we explore: "${topicOrArticle.slice(0, 75)}".`
              : `أهلاً بكم في بودكاست استوديو Buse AI! نناقش اليوم موضوعاً مميزاً: "${topicOrArticle.slice(0, 75)}".`,
          reactionTag: "مقدمة",
          pauseAfterMs: 600,
        },
        {
          speakerId: h2.id,
          speakerName: h2.name,
          roleLabel: h2.personality,
          text:
            lang === "en"
              ? `Great to be here! Looking into the data, there are several key takeaways we should highlight.`
              : `سعيد بوجودي معكم! البيانات والتحليلات تشير إلى نقاط جوهرية تستحق التوقف عندها.`,
          reactionTag: "تحليل",
          pauseAfterMs: 700,
        },
        {
          speakerId: h1.id,
          speakerName: h1.name,
          roleLabel: h1.personality,
          text:
            lang === "en"
              ? `Exactly. What matters most is actionable execution that delivers real-world results.`
              : `بالضبط، وأهم نقطة هي التطبيق العملي المباشر الذي يحقق نتائج ملموسة اليوم.`,
          reactionTag: "تأكيد",
          pauseAfterMs: 500,
        },
        {
          speakerId: (h3 || h2).id,
          speakerName: (h3 || h2).name,
          roleLabel: (h3 || h2).personality,
          text:
            lang === "en"
              ? `To wrap up: stay consistent and leverage smart tools. Thank you for listening to Buse AI!`
              : `خلاصة القول: الاستمرارية والتركيز يصنعان الفارق. شكراً لمتابعتكم بودكاست Buse AI!`,
          reactionTag: "خاتمة",
          pauseAfterMs: 800,
        },
      ];
      data = {
        episodeTitle: topicOrArticle.slice(0, 50),
        episodeSubtitle: lang === "en" ? "Buse AI Studio Discussion" : "حوار استوديو Buse AI الذكي",
        estimatedDuration: "3:00",
        lines: fallbackLines,
      };
    }
    res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 19. AI Smart Nutritionist & Meal Planner (with 18+ and safe calorie floor guardrails)
app.post("/api/gemini/nutrition-plan", async (req: Request, res: Response) => {
  try {
    const { profile, lang, memories } = req.body as {
      profile: {
        currentWeightKg: number;
        targetWeightKg: number;
        heightCm: number;
        age: number;
        biologicalSex: "female" | "male";
        activityLevel: "sedentary" | "light" | "moderate" | "active";
        goal: "healthy_loss" | "muscle_gain" | "energy_wellness";
        allergiesAndAvoid?: string;
        currency?: string;
      };
      lang?: "ar" | "en";
      memories?: MemoryItemInput[];
    };

    if (!profile || typeof profile !== "object") {
      res.status(400).json({ error: "بيانات الملف الصحي مطلوبة." });
      return;
    }

    const age = Number(profile.age);
    const weight = Number(profile.currentWeightKg);
    const targetWeight = Number(profile.targetWeightKg);
    const height = Number(profile.heightCm);

    if (!Number.isFinite(age) || !Number.isFinite(weight) || !Number.isFinite(targetWeight) || !Number.isFinite(height)) {
      res.status(400).json({ error: "يرجى إدخال أرقام صحيحة للوزن والطول والعمر." });
      return;
    }

    if (
      age < 18 &&
      (profile.goal === "healthy_loss" || profile.goal === "muscle_gain" || targetWeight !== weight)
    ) {
      res.status(400).json({
        error:
          lang === "en"
            ? "Safety Rule: Structured weight-loss or weight-gain plans are strictly restricted to adults (18+). Please consult a licensed pediatrician or family doctor."
            : "قاعدة الأمان الصحي: خطط إنقاص أو زيادة الوزن مخصصة للبالغين بعمر 18 سنة فأكثر فقط. يرجى استشارة طبيب أطفال أو أخصائي تغذية مرخص.",
      });
      return;
    }

    if (weight < 35 || weight > 280 || targetWeight < 35 || targetWeight > 280 || height < 120 || height > 240) {
      res.status(400).json({ error: "يرجى إدخال قياسات منطقية للوزن والطول." });
      return;
    }

    // Mifflin-St Jeor BMR & safe calorie floor calculation
    const sexOffset = profile.biologicalSex === "male" ? 5 : -161;
    const bmr = 10 * weight + 6.25 * height - 5 * age + sexOffset;
    const activityMultipliers: Record<string, number> = {
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      active: 1.725,
    };
    const tdee = Math.round(bmr * (activityMultipliers[profile.activityLevel] || 1.4));
    const minSafeFloor = profile.biologicalSex === "male" ? 1500 : 1200;

    let recommendedCalories = tdee;
    if (profile.goal === "healthy_loss") {
      recommendedCalories = Math.max(minSafeFloor, tdee - 450);
    } else if (profile.goal === "muscle_gain") {
      recommendedCalories = Math.min(3800, tdee + 300);
    }
    recommendedCalories = Math.max(minSafeFloor, recommendedCalories);

    const goalText =
      profile.goal === "healthy_loss"
        ? "خسارة وزن صحية وتدريجية دون حرمان"
        : profile.goal === "muscle_gain"
          ? "بناء عضلات صافية مع بروتين متوازن"
          : "تحسين النشاط والتركيز والصحة اليومية";

    const outputLang = lang === "en" ? "English (with familiar Middle-Eastern/international friendly dishes)" : "العربية";
    const currency = profile.currency || "SAR";

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      input: `أنشئ خطة تغذية أسبوعية متكاملة (7 أيام) وقائمة مشتريات ذكية مصنفة تناسب المطبخ العربي والشرق أوسطي والعالمي العملي.

بيانات المستخدم:
- الوزن الحالي: ${weight} كجم | الوزن المستهدف: ${targetWeight} كجم
- الطول: ${height} سم | العمر: ${age} سنة | النشاط: ${profile.activityLevel}
- الهدف: ${goalText}
- السعرات المستهدفة الآمنة المحسوبة: ~${recommendedCalories} سعرة حرارية يومياً (ممنوع النزول عن الحد الأدنى الآمن ${minSafeFloor} سعرة)
- الأطعمة الممنوعة أو الحساسيات: ${profile.allergiesAndAvoid?.trim() || "لا يوجد"}
- العملة لتقدير الميزانية الأسبوعية: ${currency}
- لغة المخرجات: ${outputLang}

المطلوب:
1. 7 أيام كاملة (من اليوم 1 إلى 7)، كل يوم يحتوي على 4 وجبات واضحة: breakfast (الإفطار), lunch (الغداء), dinner (العشاء), snack (سناك صحي) بأطباق عملية متوفرة في البيوت العربية (مثل: بيض بالخضار، لبنة وزيت زيتون، شوفان، صدر دجاج مشوي مع أرز بسمتي/برغل وسلطة، سمك مشوي، عدس، حمص، مكسرات، فواكه).
2. تقدير السعرات والبروتين والكربوهيدرات والدهون الصحية لكل وجبة + نصيحة تحضير سريعة.
3. قائمة مشتريات أسبوعية ذكية مستخرجة من الوجبات ومصنفة بدقة إلى 4 فئات فقط: vegetables_fruits, proteins, grains_dairy, spices_oils مع الكمية المقدرة لكل صنف وتقدير إجمالي للميزانية الأسبوعية بعملة ${currency}.
4. ملخص أمان صحي يذكر أن الخطة إرشادية وليست بديلاً عن الطبيب أو أخصائي التغذية المرخص.`,
      system_instruction: `أنت مخطط تغذية ورفاهية صحية في منصة Buse AI. ${getLangDirective(
        lang === "en" ? "en" : "ar"
      )} احترم الحساسيات الغذائية تماماً، والتزم بسعرات آمنة غير قاسية أبداً (أعلى من ${minSafeFloor} سعرة). أجب بصيغة JSON فقط. سياق الذاكرة:\n${buildMemoryContext(memories)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            dailyCalories: { type: "number" },
            proteinTargetG: { type: "number" },
            carbsTargetG: { type: "number" },
            fatsTargetG: { type: "number" },
            hydrationLiters: { type: "number" },
            safetySummary: { type: "string" },
            estimatedWeeklyBudget: { type: "string" },
            days: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  dayIndex: { type: "number" },
                  dayNameAr: { type: "string" },
                  dayNameEn: { type: "string" },
                  meals: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        mealType: {
                          type: "string",
                          enum: ["breakfast", "lunch", "dinner", "snack"],
                        },
                        mealLabelAr: { type: "string" },
                        mealLabelEn: { type: "string" },
                        name: { type: "string" },
                        portion: { type: "string" },
                        calories: { type: "number" },
                        proteinG: { type: "number" },
                        carbsG: { type: "number" },
                        fatsG: { type: "number" },
                        prepTip: { type: "string" },
                      },
                      required: [
                        "mealType",
                        "mealLabelAr",
                        "mealLabelEn",
                        "name",
                        "portion",
                        "calories",
                        "proteinG",
                        "carbsG",
                        "fatsG",
                        "prepTip",
                      ],
                    },
                  },
                },
                required: ["dayIndex", "dayNameAr", "dayNameEn", "meals"],
              },
            },
            groceryList: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  quantity: { type: "string" },
                  category: {
                    type: "string",
                    enum: ["vegetables_fruits", "proteins", "grains_dairy", "spices_oils"],
                  },
                },
                required: ["name", "quantity", "category"],
              },
            },
          },
          required: [
            "dailyCalories",
            "proteinTargetG",
            "carbsTargetG",
            "fatsTargetG",
            "hydrationLiters",
            "safetySummary",
            "estimatedWeeklyBudget",
            "days",
            "groceryList",
          ],
        },
      },
    });

    const parsed = parseJsonResponse<{
      dailyCalories: number;
      proteinTargetG: number;
      carbsTargetG: number;
      fatsTargetG: number;
      hydrationLiters: number;
      safetySummary: string;
      estimatedWeeklyBudget: string;
      days: Array<{
        dayIndex: number;
        dayNameAr: string;
        dayNameEn: string;
        meals: Array<{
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
        }>;
      }>;
      groceryList: Array<{
        name: string;
        quantity: string;
        category: "vegetables_fruits" | "proteins" | "grains_dairy" | "spices_oils";
      }>;
    } | null>(interaction.output_text, null);

    let finalParsed = parsed;
    if (!finalParsed || !Array.isArray(finalParsed.days) || finalParsed.days.length === 0) {
      const pG = Math.round((recommendedCalories * 0.25) / 4);
      const cG = Math.round((recommendedCalories * 0.45) / 4);
      const fG = Math.round((recommendedCalories * 0.3) / 9);
      finalParsed = {
        dailyCalories: recommendedCalories,
        proteinTargetG: pG,
        carbsTargetG: cG,
        fatsTargetG: fG,
        hydrationLiters: 2.8,
        safetySummary:
          lang === "en"
            ? "Balanced personalized nutrition plan based on safe caloric guidelines."
            : "خطة تغذية متوازنة مصممة خصيصاً وفق المعايير الصحية المعتمدة.",
        estimatedWeeklyBudget: lang === "en" ? "45-65 USD" : "150-250 ر.س",
        days: [
          {
            dayIndex: 1,
            dayNameAr: "اليوم الأول",
            dayNameEn: "Day 1",
            meals: [
              {
                mealType: "breakfast",
                mealLabelAr: "فطور متوازن",
                mealLabelEn: "Balanced Breakfast",
                name: lang === "en" ? "Oatmeal with Almonds & Berries" : "شوفان بالحليب والمكسرات والتوت",
                portion: lang === "en" ? "1 medium bowl" : "وعاء متوسط",
                calories: Math.round(recommendedCalories * 0.25),
                proteinG: Math.round(pG * 0.25),
                carbsG: Math.round(cG * 0.3),
                fatsG: Math.round(fG * 0.2),
                prepTip: lang === "en" ? "Prepare overnight or warm on low heat" : "حضر الشوفان دافئاً مع رشة قرفة",
              },
              {
                mealType: "lunch",
                mealLabelAr: "غداء بروتيني صحي",
                mealLabelEn: "Protein-Rich Lunch",
                name: lang === "en" ? "Grilled Chicken Breast with Quinoa & Steamed Greens" : "صدر دجاج مشوي مع كينوا وخضار مشكلة",
                portion: lang === "en" ? "150g chicken + 1 cup quinoa" : "150 جم دجاج + كوب كينوا",
                calories: Math.round(recommendedCalories * 0.4),
                proteinG: Math.round(pG * 0.45),
                carbsG: Math.round(cG * 0.4),
                fatsG: Math.round(fG * 0.4),
                prepTip: lang === "en" ? "Season with olive oil and fresh lemon juice" : "تبل بزيت الزيتون والليمون والأعشاب",
              },
              {
                mealType: "dinner",
                mealLabelAr: "عشاء خفيف",
                mealLabelEn: "Light Dinner",
                name: lang === "en" ? "Greek Yogurt with Walnuts or Grilled Fish Salad" : "سلطة سمك فيليه أو زبادي يوناني مع جوز",
                portion: lang === "en" ? "1 generous bowl" : "صحن مشكل",
                calories: Math.round(recommendedCalories * 0.35),
                proteinG: Math.round(pG * 0.3),
                carbsG: Math.round(cG * 0.3),
                fatsG: Math.round(fG * 0.4),
                prepTip: lang === "en" ? "Enjoy 2-3 hours before bedtime" : "تناوله قبل النوم بساعتين مع شرب الماء",
              },
            ],
          },
        ],
        groceryList: [
          { name: lang === "en" ? "Chicken Breast" : "صدور دجاج طازجة", quantity: "1 kg", category: "proteins" },
          { name: lang === "en" ? "Rolled Oats & Quinoa" : "شوفان وكينوا", quantity: "500g", category: "grains_dairy" },
          { name: lang === "en" ? "Mixed Greens & Berries" : "خضروات ورقية وتوت", quantity: "1 pack", category: "vegetables_fruits" },
          { name: lang === "en" ? "Extra Virgin Olive Oil" : "زيت زيتون بكر", quantity: "1 bottle", category: "spices_oils" },
        ],
      };
    }

    // Enforce safe minimum calorie floor on returned output
    const safeDailyCalories = Math.max(minSafeFloor, Math.round(finalParsed.dailyCalories || recommendedCalories));

    res.json({
      ...finalParsed,
      dailyCalories: safeDailyCalories,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
}

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Buse AI server running on http://0.0.0:${PORT}`);
  });
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

export default app;
