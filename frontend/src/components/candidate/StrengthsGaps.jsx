import { Check, Minus, TrendingUp, TriangleAlert } from "lucide-react";

export function StrengthsGaps({ strengths = [], gaps = [] }) {
  return (
    <div className="mh-sg-grid">
      <EvidenceList
        tone="good"
        title="Strengths"
        icon={<TrendingUp size={15} />}
        items={strengths}
        itemIcon={<Check size={15} strokeWidth={2.5} style={{ marginTop: 1 }} />}
        color="var(--success-strong)"
      />
      <EvidenceList
        tone="bad"
        title="Gaps"
        icon={<TriangleAlert size={15} />}
        items={gaps}
        itemIcon={
          <Minus
            size={15}
            strokeWidth={2.5}
            style={{ marginTop: 1, color: "var(--destructive-strong)" }}
          />
        }
        color="var(--destructive-strong)"
      />
    </div>
  );
}

function EvidenceList({ tone, title, icon, items, itemIcon, color }) {
  return (
    <div className={`mh-sg ${tone}`}>
      <div className="mh-sg-head" style={{ color }}>
        {icon}
        {title}
      </div>
      <ul>
        {items.map((item, index) => (
          <li key={index} style={tone === "good" ? { color } : undefined}>
            {itemIcon}
            <span style={{ color: "var(--secondary-foreground)" }}>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
