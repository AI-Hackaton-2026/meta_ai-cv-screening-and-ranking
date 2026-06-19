import { useState } from "react";
import { BarChart3, ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ScoreBar } from "@/components/ScoreBar";
import { CandidateSectionHead } from "@/components/candidate/CandidateSectionHead";
import { CATEGORIES, CATEGORY_META } from "@/lib/domain";
import { formatScore } from "@/lib/utils";

export function CategoryScores({ scores }) {
  return (
    <Card className="mh-candidate-section">
      <CandidateSectionHead
        icon={<BarChart3 size={15} />}
        title="Category scores"
        right="Tap a row for rationale"
      />
      <div className="mh-cat-list">
        {CATEGORIES.map((key, index) => {
          const data = scores?.[key];
          if (!data) return null;
          return <CategoryRow key={key} cat={key} data={data} defaultOpen={index === 0} />;
        })}
      </div>
    </Card>
  );
}

function CategoryRow({ cat, data, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <CategoryRowView
      cat={cat}
      data={data}
      open={open}
      onToggle={() => setOpen((current) => !current)}
    />
  );
}

function CategoryRowView({ cat, data, open, onToggle }) {
  return (
    <div className={`mh-catrow ${open ? "open" : ""}`}>
      <button className="mh-cathead" onClick={onToggle}>
        <span className="mh-catname">{CATEGORY_META[cat].label}</span>
        <ScoreBar score={data.score} height={8} showLabel={false} />
        <span className="mh-cat-score-wrap">
          <span className="mono mh-cat-score">{formatScore(data.score)}</span>
          <ChevronDown
            size={16}
            className="mh-cat-chevron"
            style={{ transform: open ? "rotate(180deg)" : "none" }}
          />
        </span>
      </button>
      <div className="mh-catbody-wrap">
        <div className="mh-catbody">
          <p>{data.rationale}</p>
        </div>
      </div>
    </div>
  );
}
