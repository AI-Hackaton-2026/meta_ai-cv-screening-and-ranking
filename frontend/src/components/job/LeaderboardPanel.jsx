import { LeaderboardPagination } from "@/components/job/LeaderboardPagination";
import { LeaderboardTable } from "@/components/job/LeaderboardTable";
import { LeaderboardToolbar } from "@/components/job/LeaderboardToolbar";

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
  return (
    <section className="mh-leaderboard-panel">
      <LeaderboardToolbar
        jobId={jobId}
        query={query}
        onQueryChange={setQuery}
        compareCount={compareIds.length}
        onClearCompare={() => {
          setCompareIds([]);
          setShowCompare(false);
        }}
        onShowCompare={() => setShowCompare(true)}
        onShowClearAll={() => setShowClearAll(true)}
        onRescoreAll={handleRescoreAll}
        rescoringAll={rescoringAll}
        clearingAll={clearingAll}
        leaderboardTotal={leaderboardTotal}
      />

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
        <LeaderboardTable
          rows={leaderboardRows}
          compareIds={compareIds}
          sort={sort}
          onSort={handleSort}
          onToggleCompare={toggleCompare}
          onRetry={handleRetry}
          onDeleteClick={handleDeleteClick}
          onOpenCandidate={openCandidate}
          rescoringId={rescoringId}
          deletingId={deletingId}
        />
      )}

      {!lbLoading && leaderboardTotal > 0 && (
        <LeaderboardPagination
          pageStart={pageStart}
          pageEnd={pageEnd}
          leaderboardTotal={leaderboardTotal}
          canPageBack={canPageBack}
          canPageForward={canPageForward}
          onPrevious={() => setOffset((current) => Math.max(0, current - 20))}
          onNext={() => setOffset((current) => current + 20)}
        />
      )}
    </section>
  );
}
