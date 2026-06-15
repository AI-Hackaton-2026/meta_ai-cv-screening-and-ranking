import {
  ChevronDown,
  ChevronUp,
  Download,
  GitCompare,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BatchProgress } from "@/components/BatchProgress";
import { ScoreBar, ScorePill } from "@/components/ScoreBar";
import { StatusBadge } from "@/components/StatusBadge";
import { CATEGORIES, CATEGORY_META, avatarColor, initials } from "@/lib/domain";
import { jobsApi } from "@/lib/api";

export function LeaderboardPanel({
  jobId,
  query,
  setQuery,
  compareIds,
  setCompareIds,
  setShowCompare,
  setShowClearAll,
  leaderboardRows,
  leaderboardTotal,
  lbLoading,
  pageStart,
  pageEnd,
  canPageBack,
  canPageForward,
  setOffset,
  sort,
  handleSort,
  handleRescoreAll,
  rescoringAll,
  clearingAll,
  rescoringId,
  deletingId,
  toggleCompare,
  handleRetry,
  handleDeleteClick,
  openCandidate,
}) {
  const SortIcon = ({ k }) => {
    if (sort.key !== k) return null;
    return sort.dir === "desc" ? <ChevronDown size={12} /> : <ChevronUp size={12} />;
  };

  return (
    <section className="mh-leaderboard-panel">
      <div className="mh-tabletop">
        <div className="mh-tabletop-primary">
          <div className="mh-search mh-candidate-search">
            <Search size={16} className="mh-input-icon" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search candidates..."
              aria-label="Search candidates"
            />
          </div>
          <BatchProgress jobId={jobId} />
        </div>
        <div className="mh-row">
          {compareIds.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCompareIds([]);
                setShowCompare(false);
              }}
            >
              Clear compare ({compareIds.length})
            </Button>
          )}
          {compareIds.length >= 2 && (
            <Button size="sm" onClick={() => setShowCompare(true)}>
              <GitCompare size={14} />
              Compare {compareIds.length}
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowClearAll(true)}
            disabled={clearingAll || leaderboardTotal === 0}
          >
            <Trash2 size={14} />
            Clear all
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRescoreAll}
            loading={rescoringAll}
            disabled={rescoringAll || leaderboardTotal === 0}
          >
            {!rescoringAll && <RefreshCw size={14} />}
            Rescore all
          </Button>
          <a href={jobsApi.exportCsv(jobId)} download>
            <Button variant="outline" size="sm">
              <Download size={14} />
              Export CSV
            </Button>
          </a>
        </div>
      </div>

      {lbLoading ? (
        <div className="mh-table-empty">
          <span className="mh-spinner" />
          <span>Loading candidates...</span>
        </div>
      ) : leaderboardRows.length === 0 ? (
        <div className="mh-table-empty">
          <p>No candidates match this view.</p>
          <span>Upload CVs or adjust the search term.</span>
        </div>
      ) : (
        <div className="mh-table-wrap mh-leaderboard-table-wrap">
          <table className="mh-table mh-leaderboard-table">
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
            <thead>
              <tr>
                <th className="mh-select-col"></th>
                <th>#</th>
                <th>Candidate</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort("overall_score")}>
                  <span className="flex items-center gap-1">
                    Score <SortIcon k="overall_score" />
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
              {leaderboardRows.map((entry) => {
                const isInCompare = compareIds.includes(entry.id);
                const isDone = entry.status === "done";
                const isError = entry.status === "error";

                return (
                  <tr
                    key={entry.id}
                    className={isInCompare ? "is-selected" : ""}
                    onClick={() => {
                      if (isDone || isError) openCandidate(entry.id);
                    }}
                  >
                    <td onClick={(event) => event.stopPropagation()}>
                      {isDone && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isInCompare}
                          onClick={() => toggleCompare(entry.id)}
                          className={`mh-check ${isInCompare ? "is-checked" : ""}`}
                          style={{ width: 22, height: 22 }}
                          title="Add to compare"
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
                      )}
                    </td>
                    <td>
                      <span className="mh-rank">{isDone ? entry.rank : "-"}</span>
                    </td>
                    <td>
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
                    </td>
                    <td>
                      {isDone && entry.overall_score != null ? (
                        <div className="mh-score-cell">
                          <span className="mh-score-number mono">{entry.overall_score.toFixed(1)}</span>
                          <div className="mh-scorebar-cell">
                            <ScoreBar score={entry.overall_score} height={5} showLabel={false} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-(--subtle-foreground)">-</span>
                      )}
                    </td>
                    {CATEGORIES.map((category) => (
                      <td key={category} className="center">
                        {isDone && entry.category_scores?.[category] ? (
                          <ScorePill score={entry.category_scores[category].score} />
                        ) : (
                          <span className="text-xs text-(--subtle-foreground)">-</span>
                        )}
                      </td>
                    ))}
                    <td>
                      <StatusBadge status={entry.status} />
                    </td>
                    <td onClick={(event) => event.stopPropagation()}>
                      <div className="mh-row-actions">
                        {isError && (
                          <button
                            className="mh-icon-btn"
                            disabled={rescoringId === entry.id}
                            onClick={(event) => handleRetry(event, entry.id)}
                            title={entry.error ?? "Retry scoring"}
                            aria-label={`Retry scoring ${entry.name}`}
                          >
                            <RefreshCw
                              size={14}
                              className={rescoringId === entry.id ? "animate-spin" : ""}
                            />
                          </button>
                        )}
                        <button
                          className="mh-icon-btn mh-delete-btn"
                          disabled={deletingId === entry.id}
                          onClick={(event) => handleDeleteClick(event, entry)}
                          title="Delete CV"
                          aria-label={`Delete ${entry.name}`}
                        >
                          {deletingId === entry.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!lbLoading && leaderboardTotal > 0 && (
        <div className="mh-row justify-between px-1 pt-1">
          <span className="text-xs text-(--muted-foreground)">
            Showing {pageStart}-{pageEnd} of {leaderboardTotal}
          </span>
          <div className="mh-row">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canPageBack}
              onClick={() => setOffset((current) => Math.max(0, current - 20))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canPageForward}
              onClick={() => setOffset((current) => current + 20)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
