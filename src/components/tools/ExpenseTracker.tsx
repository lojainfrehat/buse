import { useEffect, useMemo, useState } from "react";

type Category = "Food" | "Transport" | "Shopping" | "Bills" | "Entertainment" | "Other";

type Expense = {
  id: string;
  amount: number;
  category: Category;
  note: string;
  date: string;
};

const STORAGE_KEY = "buse-expenses";
const BUDGET_KEY = "buse-monthly-budget";

const CATEGORY_WORDS: Record<Exclude<Category, "Other">, string[]> = {
  Food: ["غدا", "غداء", "عشا", "عشاء", "فطور", "قهوة", "مطعم", "اكل", "food", "lunch", "dinner", "breakfast", "coffee", "restaurant", "pizza", "shawarma", "شاورما"],
  Transport: ["مواصلات", "تاكسي", "بنزين", "باص", "سرفيس", "taxi", "uber", "bus", "gas", "fuel", "transport", "petrol"],
  Shopping: ["تسوق", "ملابس", "حذاء", "shopping", "clothes", "shoes", "amazon"],
  Bills: ["فاتورة", "كهرباء", "ماء", "انترنت", "إنترنت", "هاتف", "ايجار", "إيجار", "bill", "electricity", "internet", "rent", "phone"],
  Entertainment: ["سينما", "لعب", "نتفلكس", "ترفيه", "movie", "cinema", "netflix", "game", "fun"],
};

const CATEGORY_ORDER: Category[] = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Other"];

function toWesternDigits(text: string): string {
  return text.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function detectCategory(segment: string): Category {
  const lower = segment.toLowerCase();
  for (const cat of Object.keys(CATEGORY_WORDS) as Exclude<Category, "Other">[]) {
    if (CATEGORY_WORDS[cat].some((w) => lower.includes(w.toLowerCase()))) return cat;
  }
  return "Other";
}

// Splits a sentence like "صرفت 5 دنانير غداء و 3 دنانير مواصلات" into expenses.
export function parseExpenses(input: string): Omit<Expense, "id" | "date">[] {
  const text = toWesternDigits(input);
  const segments = text.split(/[,،\n]| و | and |\+|;/i);
  const results: Omit<Expense, "id" | "date">[] = [];
  for (const segment of segments) {
    const match = segment.match(/(\d+(?:[.,]\d+)?)/);
    if (!match) continue;
    const amount = Number(match[1].replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const note = segment.replace(match[1], "").replace(/صرفت|دنانير|دينار|jod|JOD|dinar|dinars/gi, "").trim();
    results.push({ amount, category: detectCategory(segment), note: note || "بدون وصف" });
  }
  return results;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthKey(date: string): string {
  return date.slice(0, 7);
}

function loadExpenses(): Expense[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Expense[]) : [];
  } catch {
    return [];
  }
}

function loadBudget(): number {
  const raw = Number(localStorage.getItem(BUDGET_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : 100;
}

export default function ExpenseTracker() {
  const [expenses, setExpenses] = useState<Expense[]>(loadExpenses);
  const [budget, setBudget] = useState<number>(loadBudget);
  const [input, setInput] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(BUDGET_KEY, String(budget));
  }, [budget]);

  const thisMonth = monthKey(todayKey());
  const monthExpenses = useMemo(() => expenses.filter((e) => monthKey(e.date) === thisMonth), [expenses, thisMonth]);
  const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const percent = budget > 0 ? Math.min(100, Math.round((monthTotal / budget) * 100)) : 0;

  const byCategory = useMemo(() => {
    const totals: Record<Category, number> = { Food: 0, Transport: 0, Shopping: 0, Bills: 0, Entertainment: 0, Other: 0 };
    monthExpenses.forEach((e) => (totals[e.category] += e.amount));
    return totals;
  }, [monthExpenses]);

  function addFromText() {
    const parsed = parseExpenses(input);
    if (parsed.length === 0) {
      setMessage("ما لقيت مبالغ في الجملة. اكتب مثل: صرفت 5 دنانير غداء و 3 دنانير مواصلات");
      return;
    }
    const date = todayKey();
    const added = parsed.map((p) => ({ ...p, id: crypto.randomUUID(), date }));
    setExpenses((prev) => [...added, ...prev]);
    setInput("");
    setMessage(`تمت إضافة ${added.length} مصروف.`);
  }

  function removeExpense(id: string) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }

  function alertText(): string {
    if (budget <= 0) return "حدد ميزانية شهرية لتبدأ المتابعة.";
    if (percent >= 100) return "تجاوزت ميزانية هذا الشهر. خفف المصاريف غير الضرورية.";
    if (percent >= 80) return "وصلت لأكثر من 80% من الميزانية. انتبه للمصاريف الباقية.";
    const top = CATEGORY_ORDER.reduce((a, b) => (byCategory[b] > byCategory[a] ? b : a));
    if (byCategory[top] > 0) return `أكبر مصروف هذا الشهر: ${top}. فكر إذا تقدر تقلله شوي.`;
    return "وضعك ممتاز حتى الآن.";
  }

  return (
    <section dir="rtl" className="expense-tracker">
      <h2>متتبع المصاريف الذكي</h2>

      <div className="expense-input">
        <input
          type="text"
          value={input}
          placeholder="مثال: صرفت 5 دنانير غداء و 3 دنانير مواصلات"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addFromText();
          }}
        />
        <button type="button" onClick={addFromText}>إضافة</button>
      </div>
      {message && <p className="expense-message">{message}</p>}

      <div className="expense-budget">
        <label>
          الميزانية الشهرية (دينار):{" "}
          <input
            type="number"
            min={1}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
          />
        </label>
        <p>
          صرفت هذا الشهر {monthTotal.toFixed(2)} من {budget.toFixed(2)} دينار ({percent}%)
        </p>
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ background: "#e5e7eb", borderRadius: 8, height: 14, overflow: "hidden" }}
        >
          <div
            style={{
              width: `${percent}%`,
              height: "100%",
              background: percent >= 100 ? "#dc2626" : percent >= 80 ? "#f59e0b" : "#16a34a",
            }}
          />
        </div>
        <p className="expense-alert">{alertText()}</p>
      </div>

      <div className="expense-categories">
        {CATEGORY_ORDER.map((cat) => (
          <div key={cat}>
            <strong>{cat}</strong>: {byCategory[cat].toFixed(2)}
          </div>
        ))}
      </div>

      <table className="expense-table">
        <thead>
          <tr>
            <th>التاريخ</th>
            <th>الفئة</th>
            <th>الوصف</th>
            <th>المبلغ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {expenses.length === 0 && (
            <tr>
              <td colSpan={5}>لا توجد مصاريف بعد.</td>
            </tr>
          )}
          {expenses.map((e) => (
            <tr key={e.id}>
              <td>{e.date}</td>
              <td>{e.category}</td>
              <td>{e.note}</td>
              <td>{e.amount.toFixed(2)}</td>
              <td>
                <button type="button" onClick={() => removeExpense(e.id)} aria-label="حذف">
                  حذف
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
