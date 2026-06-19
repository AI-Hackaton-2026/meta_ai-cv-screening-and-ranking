import { Download, GitCompare, RefreshCw, Search, Trash2 } from "lucide-react";
import { BatchProgress } from "@/components/BatchProgress";
import { Button } from "@/components/ui/Button";
import { jobsApi } from "@/lib/api";

export function LeaderboardToolbar({
  jobId,
  query,
  onQueryChange,
  compareCount,
  onClearCompare,
  onShowCompare,
  onShowClearAll,
  onRescoreAll,
  rescoringAll,
  clearingAll,
  leaderboardTotal,
}) {
  const hasCandidates = leaderboardTotal > 0;
  const canCompare = compareCount >= 2;

  return (
    <div className="mh-tabletop">
      <div className="mh-tabletop-primary">
        <div className="mh-search mh-candidate-search">
          <Search size={16} className="mh-input-icon" />
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search candidates..."
            aria-label="Search candidates"
          />
        </div>
        <BatchProgress jobId={jobId} />
      </div>
      <div className="mh-row">
        {canCompare && (
          <Button variant="outline" size="sm" onClick={onClearCompare}>
            Clear compare ({compareCount})
          </Button>
        )}
        {canCompare && (
          <Button size="sm" onClick={onShowCompare}>
            <GitCompare size={14} />
            Compare {compareCount}
          </Button>
        )}
        <Button
          variant="danger"
          size="sm"
          onClick={onShowClearAll}
          disabled={clearingAll || !hasCandidates}
        >
          <Trash2 size={14} />
          Clear all
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onRescoreAll}
          loading={rescoringAll}
          disabled={rescoringAll || !hasCandidates}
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
  );
}
