import { useState } from "react";
import ExpenseTracker from "./ExpenseTracker";

type ToolTab = {
  id: string;
  label: string;
  component: React.ComponentType | null;
};

const TABS: ToolTab[] = [
  { id: "expense-tracker", label: "Expense Tracker", component: ExpenseTracker },
  { id: "life-planner", label: "Life Planner", component: null },
  { id: "study-studio", label: "Study Studio", component: null },
  { id: "translator-tuner", label: "Translator and Tone", component: null },
];

export default function ToolsHub() {
  const [activeId, setActiveId] = useState<string>(TABS[0].id);
  const active = TABS.find((tab) => tab.id === activeId) ?? TABS[0];
  const ActiveComponent = active.component;

  return (
    <div className="tools-hub">
      <nav className="tools-hub-tabs" role="tablist" aria-label="Smart tools">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === active.id}
            onClick={() => setActiveId(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <div className="tools-hub-body" role="tabpanel">
        {ActiveComponent ? (
          <ActiveComponent />
        ) : (
          <p>This tool is coming soon.</p>
        )}
      </div>
    </div>
  );
}
