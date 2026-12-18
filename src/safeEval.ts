import type { CustomToolInput, CustomToolResult } from "../types";

const FORBIDDEN_PATTERNS = [
  /\bwindow\b/,
  /\bdocument\b/,
  /\bglobalThis\b/,
  /\bself\b/,
  /\bfetch\b/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\beval\b/,
  /\bFunction\b/,
  /\bimport\b/,
  /\brequire\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bindexedDB\b/,
  /\bcookie\b/,
  /\blocation\b/,
  /\bnavigator\b/,
  /\bprocess\b/,
  /\bconstructor\b/,
  /__proto__/,
  /\bprototype\b/,
  /while\s*\(\s*true\s*\)/,
  /for\s*\(\s*;\s*;\s*\)/,
];

export function safelyEvaluateCustomTool(
  jsBody: string,
  inputSpecs: CustomToolInput[],
  rawValues: Record<string, string>
): { ok: true; result: CustomToolResult } | { ok: false; error: string } {
  if (!jsBody || typeof jsBody !== "string" || jsBody.length > 5000) {
    return { ok: false, error: "كود الأداة غير صالح أو يتجاوز الحد المسموح." };
  }

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(jsBody)) {
      return {
        ok: false,
        error: "تم حظر تنفيذ الكود لأنّه يحتوي على تعليمات غير مسموح بها في بيئة التشغيل الآمنة.",
      };
    }
  }

  const parsedInputs: Record<string, number | string> = {};
  for (const spec of inputSpecs) {
    const raw = rawValues[spec.name] ?? spec.defaultValue ?? "";
    if (spec.type === "number") {
      const num = Number(raw);
      parsedInputs[spec.name] = Number.isFinite(num) ? num : 0;
    } else {
      parsedInputs[spec.name] = String(raw);
    }
  }

  try {
    const fn = new Function(
      "inputs",
      `"use strict";
      const window = undefined;
      const document = undefined;
      const globalThis = undefined;
      const self = undefined;
      const fetch = undefined;
      const eval = undefined;
      const Function = undefined;
      const localStorage = undefined;
      const sessionStorage = undefined;
      ${jsBody}`
    ) as (inputs: Record<string, number | string>) => unknown;

    const output = fn(parsedInputs);

    if (output && typeof output === "object") {
      const obj = output as Record<string, unknown>;
      return {
        ok: true,
        result: {
          primaryResult: String(obj.primaryResult ?? obj.result ?? "تم الحساب"),
          unit: obj.unit ? String(obj.unit) : undefined,
          breakdown: Array.isArray(obj.breakdown)
            ? obj.breakdown.map((b) => ({
                label: String((b as { label?: unknown }).label ?? ""),
                value: String((b as { value?: unknown }).value ?? ""),
              }))
            : undefined,
        },
      };
    }

    return {
      ok: true,
      result: {
        primaryResult: String(output ?? "لا توجد نتيجة"),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: `خطأ أثناء تشغيل الدالة: ${(err as Error).message}`,
    };
  }
}
