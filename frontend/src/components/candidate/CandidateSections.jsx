import { useEffect, useId, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Download,
  Eye,
  FileText,
  ListChecks,
  Minus,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ScoreBar } from "@/components/ScoreBar";
import { StatusBadge } from "@/components/StatusBadge";
import { CATEGORIES, CATEGORY_META, REQUIREMENT_MATCH_META, avatarColor, initials } from "@/lib/domain";
import { formatScore, recommendationLabel } from "@/lib/utils";
import { candidatesApi } from "@/lib/api";

export function CandidateHeader({
  candidate,
  evaluation,
  candidateId,
  showCvPreview,
  setShowCvPreview,
  setShowInterviewDialog,
  handleRescore,
  rescoring,
}) {
  return (
    <div className="mh-pagehead mh-candidate-pagehead">
      <div className="mh-cand-head">
        <span className="mh-cand-big-avatar" style={{ background: avatarColor(candidate.name) }}>
          {initials(candidate.name)}
        </span>
        <div>
          <h1 className="mh-page-title mh-candidate-title">{candidate.name}</h1>
          <div className="mh-candidate-meta">
            <span className="mh-meta">
              <FileText size={13} />
              {candidate.original_filename}
            </span>
            <StatusBadge status={candidate.status} />
          </div>
        </div>
      </div>

      <div className="mh-row">
        {candidate.has_cv_preview && (
          <Button
            variant="outline"
            size="md"
            onClick={() => setShowCvPreview((current) => !current)}
          >
            <Eye size={15} />
            {showCvPreview ? "Hide CV" : "Preview CV"}
          </Button>
        )}
        <Button size="md" onClick={() => setShowInterviewDialog(true)}>
          <CalendarDays size={15} />
          Schedule interview
        </Button>
        <Button variant="outline" size="md" onClick={handleRescore} loading={rescoring}>
          {!rescoring && <RefreshCw size={15} />}
          Rescore
        </Button>
        {evaluation && (
          <a href={candidatesApi.exportPdf(candidateId)} download>
            <Button variant="outline" size="md">
              <Download size={15} />
              Export PDF
            </Button>
          </a>
        )}
      </div>
    </div>
  );
}

export function CvPreview({ candidate, candidateId }) {
  return (
    <Card className="mh-cv-preview-card">
      <SectionHead icon={<FileText size={15} />} title="CV preview" />
      <iframe
        className="mh-cv-preview-frame"
        src={candidatesApi.previewCv(candidateId)}
        title={`${candidate.name} CV preview`}
      />
    </Card>
  );
}

export function CandidateEvaluation({ evaluation, reqMap }) {
  const metCount =
    evaluation.requirement_matches?.filter((match) => match.status === "met").length ?? 0;
  const totalMatches = evaluation.requirement_matches?.length ?? 0;

  return (
    <>
      <div className="mh-cand-grid">
        <Card className="mh-radar-card">
          <SectionHead title="Category overview" />
          <div className="mh-radar-wrap">
            <Radar scores={evaluation.category_scores} />
          </div>
        </Card>

        <div className="mh-stack mh-cand-aside">
          <div className="mh-scorecard">
            <div>
              <p className="mh-scorecard-label">Overall score</p>
              <p className="mh-bigscore mono">{formatScore(evaluation.overall_score)}</p>
            </div>
            <div className="mh-scorecard-divider" />
            <div>
              <p className="mh-scorecard-label">Recommendation</p>
              <Badge variant={evaluation.recommendation} className="mh-rec-badge">
                {recommendationLabel(evaluation.recommendation)}
              </Badge>
            </div>
          </div>

          <Card className="mh-summary-card">
            <SectionHead icon={<ClipboardList size={15} />} title="Recruiter summary" />
            <p className="mh-summary-text">{evaluation.summary}</p>
          </Card>
        </div>
      </div>

      <CategoryScores scores={evaluation.category_scores} />
      {totalMatches > 0 && (
        <RequirementChecklist
          matches={evaluation.requirement_matches}
          reqMap={reqMap}
          metCount={metCount}
          totalMatches={totalMatches}
        />
      )}
      <StrengthsGaps strengths={evaluation.strengths} gaps={evaluation.gaps} />
    </>
  );
}

function CategoryScores({ scores }) {
  return (
    <Card className="mh-candidate-section">
      <SectionHead
        icon={<BarChart3 size={15} />}
        title="Category scores"
        right="Tap a row for rationale"
      />
      <div className="mh-cat-list">
        {CATEGORIES.map((key, index) => {
          const data = scores?.[key];
          if (!data) return null;
          return <CategoryRow key={key} cat={key} data={data} index={index} />;
        })}
      </div>
    </Card>
  );
}

function RequirementChecklist({ matches, reqMap, metCount, totalMatches }) {
  return (
    <Card className="mh-candidate-section">
      <SectionHead
        icon={<ListChecks size={15} />}
        title="Requirement checklist"
        right={`${metCount}/${totalMatches} met`}
      />
      <div className="mh-req-list">
        {matches.map((match, index) => {
          const req = reqMap[match.requirement_id];
          const meta = REQUIREMENT_MATCH_META[match.status] ?? REQUIREMENT_MATCH_META.unmet;
          const ReqIcon = meta.icon;

          return (
            <div key={`${match.requirement_id}-${index}`} className={`mh-reqcard ${meta.className}`}>
              <ReqIcon size={20} style={{ color: meta.color, marginTop: 1 }} />
              <div className="min-w-0 flex-1">
                <div className="mh-req-title-row">
                  <span className="mh-req-title">
                    {req?.text ?? `Requirement #${match.requirement_id}`}
                  </span>
                  {req && (
                    <Badge variant="muted">
                      {req.kind === "must_have" ? "Must-have" : "Nice-to-have"}
                    </Badge>
                  )}
                  <span className="mh-req-status" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </div>
                {match.evidence && match.evidence !== "Not found" ? (
                  <p className="mh-req-quote">&quot;{match.evidence}&quot;</p>
                ) : (
                  <p className="mh-req-missing">No supporting evidence found in the CV.</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function StrengthsGaps({ strengths = [], gaps = [] }) {
  return (
    <div className="mh-sg-grid">
      <div className="mh-sg good">
        <div className="mh-sg-head" style={{ color: "var(--success-strong)" }}>
          <TrendingUp size={15} />
          Strengths
        </div>
        <ul>
          {strengths.map((strength, index) => (
            <li key={index} style={{ color: "var(--success-strong)" }}>
              <Check size={15} strokeWidth={2.5} style={{ marginTop: 1 }} />
              <span style={{ color: "var(--secondary-foreground)" }}>{strength}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mh-sg bad">
        <div className="mh-sg-head" style={{ color: "var(--destructive-strong)" }}>
          <TriangleAlert size={15} />
          Gaps
        </div>
        <ul>
          {gaps.map((gap, index) => (
            <li key={index}>
              <Minus
                size={15}
                strokeWidth={2.5}
                style={{ marginTop: 1, color: "var(--destructive-strong)" }}
              />
              <span style={{ color: "var(--secondary-foreground)" }}>{gap}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SectionHead({ icon, title, right }) {
  return (
    <div className="mh-sec-head">
      <p className="mh-sec-title">
        {icon}
        {title}
      </p>
      {right && <span className="mh-section-right">{right}</span>}
    </div>
  );
}

function CategoryRow({ cat, data, index }) {
  const [open, setOpen] = useState(index === 0);

  return (
    <div className={`mh-catrow ${open ? "open" : ""}`}>
      <button className="mh-cathead" onClick={() => setOpen((current) => !current)}>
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

const RADAR_SIZE = 400;
const RADAR_PAD = 76;
const RADAR_LABEL_OUTSET = 1.34;

function Radar({ scores, size = RADAR_SIZE }) {
  const fillId = useId().replace(/:/g, "");
  const [progress, setProgress] = useState(0);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    let frame;
    let start;
    const duration = 750;

    const step = (timestamp) => {
      start ??= timestamp;
      const pct = Math.min((timestamp - start) / duration, 1);
      setProgress(1 - Math.pow(1 - pct, 3));
      if (pct < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    const fallback = setTimeout(() => setProgress(1), 900);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(fallback);
    };
  }, []);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 58;
  const viewSize = size + RADAR_PAD * 2;
  const axes = CATEGORIES.map((key, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / CATEGORIES.length;
    return { key, angle, x: Math.cos(angle), y: Math.sin(angle) };
  });
  const point = (fraction, axis) => [
    cx + axis.x * radius * fraction,
    cy + axis.y * radius * fraction,
  ];
  const polygon = axes
    .map((axis) => {
      const value = scores?.[axis.key]?.score ?? 0;
      return point((value / 100) * progress, axis).join(",");
    })
    .join(" ");
  const hoveredAxis = hovered ? axes.find((axis) => axis.key === hovered) : null;
  const hoveredValue = hovered ? (scores?.[hovered]?.score ?? 0) : 0;
  const hoveredPoint = hoveredAxis && point((hoveredValue / 100) * progress, hoveredAxis);

  return (
    <div className="mh-radar-chart">
      <svg
        width={size}
        height={size}
        viewBox={`-${RADAR_PAD} -${RADAR_PAD} ${viewSize} ${viewSize}`}
        className="mh-radar-svg"
        role="img"
        aria-label="Category score radar chart"
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <polygon
            key={fraction}
            points={axes.map((axis) => point(fraction, axis).join(",")).join(" ")}
            fill="none"
            stroke="var(--border)"
            strokeWidth="2"
          />
        ))}
        {axes.map((axis) => {
          const [x, y] = point(1, axis);
          return (
            <line
              key={axis.key}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="var(--border)"
              strokeWidth="2"
            />
          );
        })}
        <polygon
          points={polygon}
          fill={`url(#${fillId})`}
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {axes.map((axis) => {
          const value = scores?.[axis.key]?.score ?? 0;
          const [x, y] = point((value / 100) * progress, axis);
          const active = hovered === axis.key;
          return (
            <g key={axis.key}>
              <circle
                className="mh-radar-hit"
                cx={x}
                cy={y}
                r="16"
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${CATEGORY_META[axis.key].label}: ${formatScore(value)} out of 100`}
                onMouseEnter={() => setHovered(axis.key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(axis.key)}
                onBlur={() => setHovered(null)}
              />
              <circle
                cx={x}
                cy={y}
                r={active ? 6.5 : 5}
                fill="var(--primary)"
                stroke="var(--card)"
                strokeWidth="2"
                pointerEvents="none"
                className={active ? "mh-radar-point is-active" : "mh-radar-point"}
              />
            </g>
          );
        })}
        {hoveredPoint && (
          <g
            className="mh-radar-tooltip"
            transform={`translate(${hoveredPoint[0]}, ${hoveredPoint[1]})`}
            pointerEvents="none"
          >
            <rect
              x="-88"
              y="-50"
              width="176"
              height="44"
              rx="10"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <text
              x="0"
              y="-32"
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              fill="var(--muted-foreground)"
            >
              {CATEGORY_META[hovered].label}
            </text>
            <text
              x="0"
              y="-12"
              textAnchor="middle"
              fontSize="16"
              fontWeight="700"
              fill="var(--primary)"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {formatScore(hoveredValue)}
            </text>
          </g>
        )}
        {axes.map((axis) => {
          const [x, y] = point(RADAR_LABEL_OUTSET, axis);
          const textAnchor =
            axis.key === "domain_fit" ? "end" : axis.key === "experience" ? "start" : "middle";
          const active = hovered === axis.key;
          return (
            <text
              key={`${axis.key}-label`}
              x={x}
              y={y}
              textAnchor={textAnchor}
              dominantBaseline="middle"
              fontSize="13"
              fontWeight="600"
              fill={active ? "var(--primary)" : "var(--muted-foreground)"}
            >
              {CATEGORY_META[axis.key].radarLabel}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
