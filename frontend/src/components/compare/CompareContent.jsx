import { useLayoutEffect, useRef, useState } from "react";
import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { ScoreBar } from "@/components/ScoreBar";
import { CATEGORIES, CATEGORY_META } from "@/lib/domain";
import { cn, formatScore } from "@/lib/utils";

const STATUS_META = {
  met: { label: "Met", Icon: CheckCircle2, className: "mh-compare-status--met" },
  partial: { label: "Partial", Icon: MinusCircle, className: "mh-compare-status--partial" },
  unmet: { label: "Unmet", Icon: XCircle, className: "mh-compare-status--unmet" },
};

export function CompareContent({ candidates, requirements }) {
  const sortedReqs = sortRequirements(requirements);

  return (
    <div className="mh-compare-layout">
      <CompareHero candidates={candidates} />
      <CategoryScoresComparison candidates={candidates} />
      <SummaryComparison candidates={candidates} />
      {sortedReqs.length > 0 && (
        <RequirementsComparison candidates={candidates} requirements={sortedReqs} />
      )}
    </div>
  );
}

function CompareHero({ candidates }) {
  return (
    <section className="mh-compare-block mh-compare-block--hero">
      <CompareRow className="mh-compare-row--hero">
        {candidates.map((candidate) => {
          const evaluation = candidate.evaluation;
          return (
            <CompareCol key={candidate.id}>
              <article className="mh-compare-hero">
                <p className="mh-compare-hero__name">{candidate.name}</p>
                {evaluation ? (
                  <p className="mh-compare-hero__score mono">
                    {formatScore(evaluation.overall_score)}
                  </p>
                ) : (
                  <p className="mh-compare-hero__pending">No evaluation yet</p>
                )}
              </article>
            </CompareCol>
          );
        })}
      </CompareRow>
    </section>
  );
}

function CategoryScoresComparison({ candidates }) {
  return (
    <section className="mh-compare-block">
      <SectionTitle>Category scores</SectionTitle>
      <div className="mh-compare-block__body">
        {CATEGORIES.map((category) => (
          <CompareRow key={category}>
            <CompareLabel>{CATEGORY_META[category].label}</CompareLabel>
            {candidates.map((candidate) => {
              const score = candidate.evaluation?.category_scores?.[category]?.score;
              return (
                <CompareCol key={candidate.id}>
                  <ScoreBar score={score} height={5} />
                </CompareCol>
              );
            })}
          </CompareRow>
        ))}
      </div>
    </section>
  );
}

function SummaryComparison({ candidates }) {
  return (
    <section className="mh-compare-block">
      <SectionTitle>Recruiter summary</SectionTitle>
      <div className="mh-compare-block__body">
        <CompareRow>
          <CompareLabel>Summary</CompareLabel>
          {candidates.map((candidate) => (
            <CompareCol key={candidate.id}>
              <SummaryCell summary={candidate.evaluation?.summary} />
            </CompareCol>
          ))}
        </CompareRow>
      </div>
    </section>
  );
}

function RequirementsComparison({ candidates, requirements }) {
  return (
    <section className="mh-compare-block mh-compare-block--reqs">
      <div className="mh-compare-block__title-row">
        <SectionTitle>Requirements</SectionTitle>
        <RequirementStatusLegend />
      </div>
      <div className="mh-compare-reqs-scroll">
        <div className="mh-compare-block__body">
          {requirements.map((requirement) => (
            <RequirementCompareRow
              key={requirement.id}
              requirement={requirement}
              candidates={candidates}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function RequirementCompareRow({ requirement, candidates }) {
  return (
    <CompareRow className="mh-compare-row--req">
      <CompareLabel className="mh-compare-req">
        <span
          className={`mh-compare-req-kind ${
            requirement.kind === "must_have"
              ? "mh-compare-req-kind--must"
              : "mh-compare-req-kind--nice"
          }`}
        >
          {requirement.kind === "must_have" ? "Must-have" : "Nice-to-have"}
        </span>
        <span className="mh-compare-req-text">{requirement.text}</span>
      </CompareLabel>
      {candidates.map((candidate) => {
        const matchMap = buildMatchMap(candidate.evaluation?.requirement_matches);
        return (
          <CompareCol key={candidate.id}>
            <ReqStatusCell match={matchMap[requirement.id]} />
          </CompareCol>
        );
      })}
    </CompareRow>
  );
}

function RequirementStatusLegend() {
  return (
    <div className="mh-compare-legend" aria-hidden>
      {Object.values(STATUS_META).map(({ label, Icon, className }) => (
        <span key={label} className={`mh-compare-legend__item ${className}`}>
          <Icon size={12} />
          {label}
        </span>
      ))}
    </div>
  );
}

function SummaryCell({ summary }) {
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const textRef = useRef(null);
  const text = summary?.trim();

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    setTruncated(el.scrollHeight > el.clientHeight + 1);
  }, [text, expanded]);

  if (!text) {
    return <p className="mh-compare-summary__text">&mdash;</p>;
  }

  const showToggle = truncated || expanded;

  return (
    <div className={cn("mh-compare-summary", expanded && "is-expanded")}>
      <p ref={textRef} className="mh-compare-summary__text">
        {text}
      </p>
      {showToggle && (
        <button
          type="button"
          className="mh-compare-summary__toggle"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </div>
  );
}

function ReqStatusCell({ match }) {
  if (!match) {
    return <span className="mh-compare-status mh-compare-status--empty">&mdash;</span>;
  }

  const meta = STATUS_META[match.status] ?? STATUS_META.unmet;
  const { Icon, label, className } = meta;
  const hasEvidence = match.evidence && match.evidence !== "Not found";

  return (
    <div className={`mh-compare-status ${className}`}>
      <span className="mh-compare-status__head">
        <Icon size={14} aria-hidden />
        <span>{label}</span>
      </span>
      {hasEvidence && (
        <p className="mh-compare-status__evidence" title={match.evidence}>
          &ldquo;{match.evidence}&rdquo;
        </p>
      )}
    </div>
  );
}

function CompareRow({ children, className }) {
  return <div className={cn("mh-compare-row", className)}>{children}</div>;
}

function CompareLabel({ children, className, hidden }) {
  return (
    <div
      className={cn("mh-compare-cell mh-compare-cell--label", className)}
      aria-hidden={hidden || undefined}
    >
      {children}
    </div>
  );
}

function CompareCol({ children, className }) {
  return <div className={cn("mh-compare-cell mh-compare-cell--data", className)}>{children}</div>;
}

function SectionTitle({ children }) {
  return <h3 className="mh-compare-block__title">{children}</h3>;
}

function sortRequirements(requirements) {
  const order = { must_have: 0, nice_to_have: 1 };
  return [...requirements].sort((a, b) => {
    const ka = order[a.kind] ?? 2;
    const kb = order[b.kind] ?? 2;
    if (ka !== kb) return ka - kb;
    return a.id - b.id;
  });
}

function buildMatchMap(matches) {
  return Object.fromEntries((matches ?? []).map((match) => [match.requirement_id, match]));
}
