import { ChevronDown, ChevronUp, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { ScoreBar, ScorePill } from "@/components/ScoreBar";
import { StatusBadge } from "@/components/StatusBadge";
import { CATEGORIES, CATEGORY_META, avatarColor, initials } from "@/lib/domain";

export function LeaderboardTable({
  rows,
  compareIds,
  sort,
  onSort,
  onToggleCompare,
  onRetry,
  onDeleteClick,
  onOpenCandidate,
  rescoringId,
  deletingId,
}) {
  return (
    <div className="mh-table-wrap mh-leaderboard-table-wrap">
      <table className="mh-table mh-leaderboard-table">
        <LeaderboardColgroup />
        <thead>
          <tr>
            <th className="mh-select-col"></th>
            <th>#</th>
            <th>Candidate</th>
            <th className="cursor-pointer select-none" onClick={() => onSort("overall_score")}>
              <span className="flex items-center gap-1">
                Score <SortIcon sort={sort} columnKey="overall_score" />
              </span>
            </th>
            {CATEGORIES.map((category) => (
              <th key={category} className="center">
                {CATEGORY_META[category].shortLabel}
              </th>
            ))}
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <LeaderboardRow
              key={entry.id}
              entry={entry}
              isInCompare={compareIds.includes(entry.id)}
              onToggleCompare={onToggleCompare}
              onRetry={onRetry}
              onDeleteClick={onDeleteClick}
              onOpenCandidate={onOpenCandidate}
              rescoringId={rescoringId}
              deletingId={deletingId}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeaderboardColgroup() {
  return (
    <colgroup>
      <col className="mh-col-select" />
      <col className="mh-col-rank" />
      <col className="mh-col-candidate" />
      <col className="mh-col-score" />
      <col className="mh-col-category" />
      <col className="mh-col-category" />
      <col className="mh-col-category" />
      <col className="mh-col-category" />
      <col className="mh-col-status" />
      <col className="mh-col-action" />
    </colgroup>
  );
}

function LeaderboardRow({
  entry,
  isInCompare,
  onToggleCompare,
  onRetry,
  onDeleteClick,
  onOpenCandidate,
  rescoringId,
  deletingId,
}) {
  const isDone = entry.status === "done";
  const isError = entry.status === "error";

  return (
    <tr
      className={isInCompare ? "is-selected" : ""}
      onClick={() => {
        if (isDone || isError) onOpenCandidate(entry.id);
      }}
    >
      <td onClick={(event) => event.stopPropagation()}>
        {isDone && (
          <CompareToggle
            checked={isInCompare}
            onClick={() => onToggleCompare(entry.id)}
            label={`Add ${entry.name} to compare`}
          />
        )}
      </td>
      <td>
        <span className="mh-rank">{isDone ? entry.rank : "-"}</span>
      </td>
      <td>
        <CandidateCell entry={entry} isError={isError} />
      </td>
      <td>
        <OverallScoreCell entry={entry} isDone={isDone} />
      </td>
      {CATEGORIES.map((category) => (
        <CategoryScoreCell key={category} entry={entry} category={category} isDone={isDone} />
      ))}
      <td>
        <StatusBadge status={entry.status} />
      </td>
      <td onClick={(event) => event.stopPropagation()}>
        <LeaderboardRowActions
          entry={entry}
          isError={isError}
          rescoringId={rescoringId}
          deletingId={deletingId}
          onRetry={onRetry}
          onDeleteClick={onDeleteClick}
        />
      </td>
    </tr>
  );
}

function CompareToggle({ checked, onClick, label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className={`mh-check ${checked ? "is-checked" : ""}`}
      style={{ width: 22, height: 22 }}
      title="Add to compare"
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" width={13} height={13} aria-hidden="true">
        <path
          d="M5 12.5l4.2 4.3L19 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mh-check-path"
        />
      </svg>
    </button>
  );
}

function CandidateCell({ entry, isError }) {
  return (
    <div className="mh-candidate-cell">
      <span className="mh-cand-avatar" style={{ background: avatarColor(entry.name) }}>
        {initials(entry.name)}
      </span>
      <div className="min-w-0">
        <p className="mh-cand-name">{entry.name}</p>
        <p className="mh-cand-file">{entry.original_filename}</p>
        {isError && entry.error && (
          <p className="mh-error-line" title={entry.error}>
            {entry.error}
          </p>
        )}
      </div>
    </div>
  );
}

function OverallScoreCell({ entry, isDone }) {
  if (!isDone || entry.overall_score == null) {
    return <span className="text-xs text-(--subtle-foreground)">-</span>;
  }

  return (
    <div className="mh-score-cell">
      <span className="mh-score-number mono">{entry.overall_score.toFixed(1)}</span>
      <div className="mh-scorebar-cell">
        <ScoreBar score={entry.overall_score} height={5} showLabel={false} />
      </div>
    </div>
  );
}

function CategoryScoreCell({ entry, category, isDone }) {
  return (
    <td className="center">
      {isDone && entry.category_scores?.[category] ? (
        <ScorePill score={entry.category_scores[category].score} />
      ) : (
        <span className="text-xs text-(--subtle-foreground)">-</span>
      )}
    </td>
  );
}

function LeaderboardRowActions({
  entry,
  isError,
  rescoringId,
  deletingId,
  onRetry,
  onDeleteClick,
}) {
  const isRescoring = rescoringId === entry.id;
  const isDeleting = deletingId === entry.id;

  return (
    <div className="mh-row-actions">
      {isError && (
        <button
          className="mh-icon-btn"
          disabled={isRescoring}
          onClick={(event) => onRetry(event, entry.id)}
          title={entry.error ?? "Retry scoring"}
          aria-label={`Retry scoring ${entry.name}`}
        >
          <RefreshCw size={14} className={isRescoring ? "animate-spin" : ""} />
        </button>
      )}
      <button
        className="mh-icon-btn mh-delete-btn"
        disabled={isDeleting}
        onClick={(event) => onDeleteClick(event, entry)}
        title="Delete CV"
        aria-label={`Delete ${entry.name}`}
      >
        {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
      </button>
    </div>
  );
}

function SortIcon({ sort, columnKey }) {
  if (sort.key !== columnKey) return null;
  return sort.dir === "desc" ? <ChevronDown size={12} /> : <ChevronUp size={12} />;
}
