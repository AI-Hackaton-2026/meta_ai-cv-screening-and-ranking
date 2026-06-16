import { Button } from "@/components/ui/Button";

export function LeaderboardPagination({
  pageStart,
  pageEnd,
  leaderboardTotal,
  canPageBack,
  canPageForward,
  onPrevious,
  onNext,
}) {
  return (
    <div className="mh-row justify-between px-1 pt-1">
      <span className="text-xs text-(--muted-foreground)">
        Showing {pageStart}-{pageEnd} of {leaderboardTotal}
      </span>
      <div className="mh-row">
        <Button type="button" variant="outline" size="sm" disabled={!canPageBack} onClick={onPrevious}>
          Previous
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!canPageForward} onClick={onNext}>
          Next
        </Button>
      </div>
    </div>
  );
}
