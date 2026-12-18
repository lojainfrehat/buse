import os
import json
import sqlite3
from datetime import datetime
from flask import Flask, render_template_string, request, jsonify
from google import genai
from google.genai import types

app = Flask(__name__)

# تهيئة عميل Gemini (يتطلب ضبط GEMINI_API_KEY في إعدادات الاستضافة)
client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))
MODEL_ID = "gemini-2.5-flash"
DB_PATH = "buse_ai.db"

# --- واجهة المستخدم المدمجة (HTML + CSS + JS) ---
HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Buse AI — الوكيل الذكي المستقل</title>
    <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
    <style>
        :root {
            --bg: #0f172a;
            --card: #1e293b;
            --text: #f8fafc;
            --muted: #94a3b8;
            --primary: #3b82f6;
            --success: #10b981;
            --warning: #f59e0b;
            --danger: #ef4444;
        }
        body {
            font-family: system-ui, -apple-system, sans-serif;
            background-color: var(--bg);
            color: var(--text);
            margin: 0;
            padding: 20px;
            line-height: 1.6;
        }
        .container { max-width: 900px; margin: 0 auto; }
        header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 10px;
            border-bottom: 1px solid #334155;
            padding-bottom: 15px;
            margin-bottom: 25px;
        }
        .tabs button {
            background: transparent;
            border: 1px solid #334155;
            color: var(--text);
            padding: 8px 16px;
            border-radius: 8px;
            cursor: pointer;
            margin-right: 8px;
        }
        .tabs button.active { background: var(--primary); border-color: var(--primary); }
        .tab-content { display: none; }
        .tab-content.active { display: block; }
        .input-box {
            background: var(--card);
            padding: 20px;
            border-radius: 12px;
            margin-bottom: 20px;
        }
        textarea {
            width: 100%;
            background: #0f172a;
            border: 1px solid #334155;
            color: var(--text);
            padding: 12px;
            border-radius: 8px;
            font-size: 16px;
            box-sizing: border-box;
            resize: vertical;
        }
        .btn {
            background: var(--primary);
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            margin-top: 10px;
        }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-success { background: var(--success); }
        .btn-warning { background: var(--warning); color: #000; }
        .btn-danger { background: var(--danger); padding: 6px 12px; font-size: 14px; margin-top: 0; }
        .step-card {
            background: var(--card);
            border-right: 4px solid var(--primary);
            padding: 16px;
            border-radius: 8px;
            margin-bottom: 15px;
        }
        .step-card.sensitive { border-right-color: var(--warning); }
        .step-card.done { border-right-color: var(--success); }
        .badge {
            font-size: 12px;
            padding: 3px 8px;
            border-radius: 4px;
            background: #334155;
        }
        .badge.warn { background: var(--warning); color: #000; font-weight: bold; }
        .output-box {
            background: #0f172a;
            padding: 15px;
            border-radius: 8px;
            margin-top: 12px;
            border: 1px solid #334155;
            overflow-x: auto;
        }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #334155; padding: 8px; text-align: right; }
        th { background: #1e293b; }
        .log-item, .mem-item {
            background: var(--card);
            padding: 12px 16px;
            border-radius: 8px;
            margin-bottom: 10px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
        }
    </style>
</head>
<body>
<div class="container">
    <header>
        <h2>🤖 Buse AI <span style="font-size:14px; color:var(--muted);">الوكيل الذكي المستقل</span></h2>
        <div class="tabs">
            <button class="active" onclick="switchTab('workspace', this)">مساحة العمل</button>
            <button onclick="switchTab('logs', this)">سجل العمليات</button>
            <button onclick="switchTab('memory', this)">الذاكرة</button>
        </div>
    </header>

    <!-- 1. مساحة العمل -->
    <div id="workspace" class="tab-content active">
        <div class="input-box">
            <label for="goalInput"><strong>ما هو هدفك أو مشروعك اليوم؟</strong></label>
            <textarea id="goalInput" rows="3" placeholder="مثال: أريد إنشاء قناة يوتيوب عن الألعاب، أو قارن لي أفضل 3 لابتوبات للدراسة في جدول..."></textarea>
            <button id="planBtn" class="btn" onclick="generatePlan()">🚀 نفّذ المهمة (قسّم إلى خطوات)</button>
        </div>

        <div id="projectHeader" style="display:none; margin-bottom:15px;">
            <h3 id="projectTitle"></h3>
        </div>
        <div id="stepsContainer"></div>
    </div>

    <!-- 2. سجل العمليات -->
    <div id="logs" class="tab-content">
        <h3>📜 سجل نشاط Buse AI</h3>
        <div id="logsList"></div>
    </div>

    <!-- 3. الذاكرة -->
    <div id="memory" class="tab-content">
        <h3>🧠 ماذا يتذكر Buse عنك؟</h3>
        <p style="color:var(--muted);">يمكنك مراجعة أو حذف أي معلومة حفظها الوكيل عن اهتماماتك.</p>
        <div id="memoryList"></div>
    </div>
</div>

<script>
    let currentGoal = "";
    let currentSteps = [];

    function switchTab(tabId, btn) {
        document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.tabs button').forEach(el => el.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
        btn.classList.add('active');
        if (tabId === 'logs' || tabId === 'memory') loadDashboardData();
    }

    async function generatePlan() {
        const goal = document.getElementById("goalInput").value.trim();
        if (!goal) return alert("اكتب هدفك أولاً!");

        const btn = document.getElementById("planBtn");
        btn.disabled = true;
        btn.innerText = "⏳ جاري تحليل الهدف وتقسيم الخطوات...";
        currentGoal = goal;

        try {
            const res = await fetch("/api/plan", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ goal })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            document.getElementById("projectHeader").style.display = "block";
            document.getElementById("projectTitle").innerText = "📌 المشروع: " + data.project_title;
            currentSteps = data.steps;
            renderSteps();
        } catch (err) {
            alert("حدث خطأ: " + err.message);
        } finally {
            btn.disabled = false;
            btn.innerText = "🚀 نفّذ المهمة (قسّم إلى خطوات)";
        }
    }

    function renderSteps() {
        const container = document.getElementById("stepsContainer");
        container.innerHTML = "";

        currentSteps.forEach((step, index) => {
            const isSensitive = step.requires_approval;
            const card = document.createElement("div");
            card.className = `step-card ${isSensitive ? 'sensitive' : ''}`;
            card.id = `step-card-${index}`;

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong>الخطوة ${step.step_id}: ${step.title}</strong>
                    ${isSensitive ? '<span class="badge warn">⚠️ تتطلب موافقة مسبقة</span>' : '<span class="badge">آمنة</span>'}
                </div>
                <p style="color:var(--muted); margin: 8px 0;">${step.description}</p>
                <button id="exec-btn-${index}" class="btn ${isSensitive ? 'btn-warning' : 'btn-success'}" onclick="runStep(${index}, false)">
                    ${isSensitive ? 'طلب موافقة وتنفيذ' : '▶️ ابدأ تنفيذ الخطوة'}
                </button>
                <div id="output-${index}" class="output-box" style="display:none;"></div>
            `;
            container.appendChild(card);
        });
    }

    async function runStep(index, approved) {
        const step = currentSteps[index];
        const btn = document.getElementById(`exec-btn-${index}`);
        const outBox = document.getElementById(`output-${index}`);

        btn.disabled = true;
        btn.innerText = "⏳ جاري التنفيذ...";

        try {
            const res = await fetch("/api/execute_step", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ goal: currentGoal, step, approved })
            });
            const data = await res.json();

            if (data.status === "needs_approval") {
                btn.disabled = false;
                btn.innerText = "✅ أوافق على التنفيذ";
                btn.onclick = () => runStep(index, true);
                outBox.style.display = "block";
                outBox.innerHTML = `<strong style="color:var(--warning);">🛑 توقف للأمان:</strong> ${data.message}`;
                return;
            }

            if (data.status === "completed") {
                document.getElementById(`step-card-${index}`).classList.add("done");
                btn.innerText = "✔️ مكتملة";
                outBox.style.display = "block";
                outBox.innerHTML = marked.parse(data.output);
            }
        } catch (err) {
            btn.disabled = false;
            btn.innerText = "إعادة المحاولة";
            alert("خطأ أثناء التنفيذ: " + err.message);
        }
    }

    async function loadDashboardData() {
        const res = await fetch("/api/data");
        const data = await res.json();

        const logsList = document.getElementById("logsList");
        logsList.innerHTML = data.logs.length ? "" : "<p>لا توجد عمليات مسجلة بعد.</p>";
        data.logs.forEach(l => {
            logsList.innerHTML += `
                <div class="log-item">
                    <div>
                        <strong>${l.action}</strong>: ${l.details}
                        <div style="font-size:12px; color:var(--muted);">${l.time}</div>
                    </div>
                    <span class="badge">${l.status}</span>
                </div>`;
        });

        const memList = document.getElementById("memoryList");
        memList.innerHTML = data.memories.length ? "" : "<p>الذاكرة فارغة حالياً.</p>";
        data.memories.forEach(m => {
            memList.innerHTML += `
                <div class="mem-item">
                    <div>
                        <span>${m.fact}</span>
                        <div style="font-size:12px; color:var(--muted);">${m.time}</div>
                    </div>
                    <button class="btn btn-danger" onclick="deleteMemory(${m.id})">حذف</button>
                </div>`;
        });
    }

    async function deleteMemory(id) {
        await fetch(`/api/memory/${id}`, { method: "DELETE" });
        loadDashboardData();
    }
</script>
</body>
</html>"""

# --- دوال قاعدة البيانات ---
def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS activity_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    action TEXT,
                    details TEXT,
                    status TEXT,
                    timestamp TEXT
                )''')
    c.execute('''CREATE TABLE IF NOT EXISTS memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    fact TEXT,
                    created_at TEXT
                )''')
    conn.commit()
    conn.close()

def log_activity(action, details, status="مكتمل"):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    c.execute("INSERT INTO activity_log (action, details, status, timestamp) VALUES (?, ?, ?, ?)",
              (action, details, status, now))
    conn.commit()
    conn.close()

def get_memories_text():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT fact FROM memory")
    rows = c.fetchall()
    conn.close()
    if not rows:
        return "لا توجد ذكريات محفوظة بعد."
    return "\n".join([f"- {r[0]}" for r in rows])

init_db()

# --- مسارات التطبيق (Routes) ---
@app.route("/")
def index():
    return render_template_string(HTML_TEMPLATE)

@app.route("/api/plan", methods=["POST"])
def create_plan():
    data = request.json
    goal = data.get("goal", "").strip()
    if not goal:
        return jsonify({"error": "الرجاء إدخال الهدف أولاً"}), 400

    memories = get_memories_text()
    prompt = f"""
    أنت "Buse AI"، وكيل ذكي مستقل لإدارة وتنفيذ المشاريع.
    ذكريات المستخدم السابقة:
    {memories}

    هدف المستخدم الحالي: "{goal}"

    قم بتقسيم هذا الهدف إلى 4 إلى 6 خطوات عملية واضحة.
    حدد بدقة إذا كانت الخطوة "حساسة" (requires_approval: true) مثل: إرسال بريد، نشر محتوى، حذف بيانات، أو إجراء عملية شراء.
    أرجع النتيجة بصيغة JSON فقط بهذا الشكل الدقيق:
    {{
        "project_title": "عنوان مختصر للمشروع",
        "steps": [
            {{
                "step_id": 1,
                "title": "عنوان الخطوة",
                "description": "وصف دقيق لما سيتم تنفيذه",
                "requires_approval": false,
                "approval_reason": ""
            }}
        ],
        "extracted_memory": "معلومة جديدة مهمة عن اهتمامات المستخدم لحفظها في الذاكرة (أو اتركها فارغة)"
    }}
    """

    try:
        response = client.models.generate_content(
            model=MODEL_ID,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.4
            )
        )
        plan_data = json.loads(response.text)

        new_mem = plan_data.get("extracted_memory", "").strip()
        if new_mem:
            conn = sqlite3.connect(DB_PATH)
            c = conn.cursor()
            c.execute("INSERT INTO memory (fact, created_at) VALUES (?, ?)",
                      (new_mem, datetime.now().strftime("%Y-%m-%d %H:%M")))
            conn.commit()
            conn.close()

        log_activity("تخطيط مهمة جديدة", f"تم تقسيم الهدف: {goal}")
        return jsonify(plan_data)

    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/execute_step", methods=["POST"])
def execute_step():
    data = request.json
    goal = data.get("goal")
    step = data.get("step")
    approved = data.get("approved", False)

    if step.get("requires_approval") and not approved:
        log_activity("طلب موافقة", f"توقف النظام بانتظار الموافقة على: {step.get('title')}", "بانتظار الموافقة")
        return jsonify({
            "status": "needs_approval",
            "message": f"هذه الخطوة حساسة: {step.get('approval_reason') or step.get('title')}. هل تسمح بالمتابعة؟"
        })

    memories = get_memories_text()
    prompt = f"""
    أنت Buse AI. الهدف العام للمشروع هو: "{goal}".
    ذكريات المستخدم: {memories}
    
    نفّذ الآن هذه الخطوة بالتفصيل وبجودة احترافية عالية:
    الخطوة: {step.get('title')}
    التفاصيل: {step.get('description')}

    إذا كانت الخطوة تتطلب مقارنة أو خطة أو جدولاً، استخدم جداول Markdown منسقة بوضوح باللغة العربية.
    """

    try:
        response = client.models.generate_content(
            model=MODEL_ID,
            contents=prompt
        )
        log_activity("تنفيذ خطوة", f"تم إنجاز: {step.get('title')}", "مكتمل")
        return jsonify({
            "status": "completed",
            "output": response.text
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/data", methods=["GET"])
def get_dashboard_data():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, action, details, status, timestamp FROM activity_log ORDER BY id DESC LIMIT 30")
    logs = [{"id": r[0], "action": r[1], "details": r[2], "status": r[3], "time": r[4]} for r in c.fetchall()]

    c.execute("SELECT id, fact, created_at FROM memory ORDER BY id DESC")
    memories = [{"id": r[0], "fact": r[1], "time": r[2]} for r in c.fetchall()]
    conn.close()

    return jsonify({"logs": logs, "memories": memories})

@app.route("/api/memory/<int:mem_id>", methods=["DELETE"])
def delete_memory(mem_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM memory WHERE id = ?", (mem_id,))
    conn.commit()
    conn.close()
    log_activity("تعديل الذاكرة", f"قام المستخدم بحذف ذكرى رقم #{mem_id}")
    return jsonify({"status": "deleted"})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
