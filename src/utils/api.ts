import type { AppLang } from "../types";

function getActiveLang(): AppLang {
  try {
    const raw = localStorage.getItem("buse_ai_lang_v1");
    if (raw && JSON.parse(raw) === "en") return "en";
  } catch {
    // Ignore storage read errors
  }
  return "ar";
}

export async function postGemini<TResponse>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<TResponse> {
  const activeLang = (payload.lang as AppLang | undefined) || getActiveLang();
  let groqApiKey = "";
  try {
    groqApiKey = localStorage.getItem("buse_ai_groq_api_key_v1") || "";
  } catch {
    // Ignore
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(groqApiKey ? { "x-groq-api-key": groqApiKey } : {}),
    },
    body: JSON.stringify({
      ...payload,
      lang: activeLang,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as TResponse & { error?: string };

  if (!response.ok) {
    throw new Error(
      data.error ||
        (activeLang === "en"
          ? `Request failed (${response.status})`
          : `فشل الطلب (${response.status})`)
    );
  }

  return data;
}
