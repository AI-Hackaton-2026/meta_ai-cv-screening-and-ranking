import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Info, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { CompareView } from "@/components/CompareView";
import { Markdown } from "@/components/Markdown";
import { JobSidebar } from "@/components/job/JobSidebar";
import { LeaderboardPanel } from "@/components/job/LeaderboardPanel";
import { useDebounce } from "@/hooks/useDebounce";
import {
  useBatchStatus,
  useClearCandidatesForJob,
  useDeleteCandidateForJob,
  useJob,
  useLeaderboard,
  useRescoreAllForJob,
  useRescoreForJob,
} from "@/lib/queries";
import { apiErrorMessage } from "@/lib/api";

const PAGE_SIZE = 20;

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const jobId = Number(id);

  const { data: job, isLoading: jobLoading } = useJob(jobId, {
    refetchInterval: (query) => {
      const currentJob = query?.state?.data;
      return currentJob?.extraction_status === "pending" ||
        currentJob?.extraction_status === "extracting"
        ? 1500
        : false;
    },
  });
  const { data: statusData } = useBatchStatus(jobId, { refetchInterval: 3000 });
  const { mutateAsync: rescoreCandidate } = useRescoreForJob(jobId);
  const { mutateAsync: rescoreAll } = useRescoreAllForJob(jobId);
  const { mutateAsync: deleteCandidate } = useDeleteCandidateForJob(jobId);
  const { mutateAsync: clearCandidates } = useClearCandidatesForJob(jobId);

  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [showAboutRole, setShowAboutRole] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [sort, setSort] = useState({ key: "overall_score", dir: "desc" });
  const [offset, setOffset] = useState(0);
  const [rescoringId, setRescoringId] = useState(null);
  const [rescoringAll, setRescoringAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [showClearAll, setShowClearAll] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [candidateToDelete, setCandidateToDelete] = useState(null);

  const leaderboardParams = {
    search: debouncedQuery.trim() || undefined,
    offset,
    limit: PAGE_SIZE,
    sort_dir: sort.dir,
  };
  const hasActive = statusData ? statusData.pending + statusData.processing > 0 : false;
  const { data: leaderboard, isLoading: lbLoading } = useLeaderboard(jobId, leaderboardParams, {
    refetchInterval: (queryState) => {
      const rows = queryState?.state?.data?.items ?? [];
      const leaderboardHasActive = rows.some(
        (entry) => entry.status === "pending" || entry.status === "processing"
      );
      return hasActive || leaderboardHasActive ? 2000 : false;
    },
  });

  const leaderboardRows = leaderboard?.items ?? [];
  const leaderboardTotal = leaderboard?.total ?? 0;
  const pageStart = leaderboardTotal === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_SIZE, leaderboardTotal);

  useEffect(() => {
    setOffset(0);
  }, [debouncedQuery]);

  useEffect(() => {
    if (leaderboardTotal > 0 && offset >= leaderboardTotal) {
      setOffset(Math.floor((leaderboardTotal - 1) / PAGE_SIZE) * PAGE_SIZE);
    }
  }, [leaderboardTotal, offset]);

  if (jobLoading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-(--muted-foreground)">
        <span className="mh-spinner" />
        <span className="text-sm">Loading job...</span>
      </div>
    );
  }

  if (!job) return <p className="text-sm text-(--muted-foreground)">Job not found.</p>;

  const mustHave = job.requirements?.filter((r) => r.kind === "must_have") ?? [];
  const niceToHave = job.requirements?.filter((r) => r.kind === "nice_to_have") ?? [];
  const screenedCount = statusData?.done ?? 0;

  const toggleCompare = (candidateId) => {
    setCompareIds((prev) =>
      prev.includes(candidateId)
        ? prev.filter((item) => item !== candidateId)
        : prev.length < 4
          ? [...prev, candidateId]
          : prev
    );
  };

  const handleSort = (key) => {
    setOffset(0);
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }
    );
  };

  const handleRetry = async (event, candidateId) => {
    event.stopPropagation();
    setRescoringId(candidateId);
    try {
      await rescoreCandidate(candidateId);
      toast.success("Rescore queued.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Rescore failed."));
    } finally {
      setRescoringId(null);
    }
  };

  const handleRescoreAll = async () => {
    setRescoringAll(true);
    try {
      const result = await rescoreAll();
      toast.success(`${result.queued ?? 0} candidate${result.queued === 1 ? "" : "s"} queued.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to rescore candidates."));
    } finally {
      setRescoringAll(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setClearingAll(true);
    try {
      const result = await clearCandidates();
      setCompareIds([]);
      setShowCompare(false);
      setOffset(0);
      setShowClearAll(false);
      toast.success(`${result.deleted ?? 0} candidate${result.deleted === 1 ? "" : "s"} removed.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to clear candidates."));
    } finally {
      setClearingAll(false);
    }
  };

  const handleDeleteClick = (event, candidate) => {
    event.stopPropagation();
    setCandidateToDelete(candidate);
  };

  const handleCancelDelete = () => {
    if (!deletingId) setCandidateToDelete(null);
  };

  const handleConfirmDelete = async () => {
    if (!candidateToDelete) return;

    setDeletingId(candidateToDelete.id);
    try {
      await deleteCandidate(candidateToDelete.id);
      setCompareIds((current) => current.filter((item) => item !== candidateToDelete.id));
      setCandidateToDelete(null);
      toast.success("CV deleted.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to delete CV."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mh-page mh-job-detail-page">
      <div className="mh-job-hero">
        <div>
          <h1 className="mh-job-title-main">
            {job.title}
            <button
              type="button"
              className="mh-role-info-button"
              onClick={() => setShowAboutRole(true)}
              aria-label="About this role"
              title="About this role"
            >
              <Info size={15} />
            </button>
          </h1>
          <p className="mh-page-sub">
            {mustHave.length + niceToHave.length} requirements extracted · {screenedCount} candidate
            {screenedCount !== 1 ? "s" : ""} screened
          </p>
          {job.extraction_status === "extracting" && (
            <span className="mh-inline-processing">
              <span className="mh-spinner mh-spinner-xs" />
              Extracting requirements...
            </span>
          )}
        </div>
      </div>

      <div className="mh-job-detail-grid">
        <JobSidebar jobId={jobId} job={job} mustHave={mustHave} niceToHave={niceToHave} />
        <LeaderboardPanel
          jobId={jobId}
          query={query}
          setQuery={setQuery}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          setShowCompare={setShowCompare}
          setShowClearAll={setShowClearAll}
          leaderboardRows={leaderboardRows}
          leaderboardTotal={leaderboardTotal}
          lbLoading={lbLoading}
          pageStart={pageStart}
          pageEnd={pageEnd}
          canPageBack={offset > 0}
          canPageForward={offset + PAGE_SIZE < leaderboardTotal}
          setOffset={setOffset}
          sort={sort}
          handleSort={handleSort}
          handleRescoreAll={handleRescoreAll}
          rescoringAll={rescoringAll}
          clearingAll={clearingAll}
          rescoringId={rescoringId}
          deletingId={deletingId}
          toggleCompare={toggleCompare}
          handleRetry={handleRetry}
          handleDeleteClick={handleDeleteClick}
          openCandidate={(candidateId) =>
            navigate(`/candidates/${candidateId}`, { state: { from: `/jobs/${jobId}` } })
          }
        />
      </div>

      {showCompare && compareIds.length >= 2 && (
        <CompareView
          candidateIds={compareIds}
          requirements={job.requirements ?? []}
          onClose={() => setShowCompare(false)}
        />
      )}

      <Dialog
        open={showAboutRole}
        onClose={() => setShowAboutRole(false)}
        title="About this role"
        size="lg"
      >
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-semibold text-(--foreground)">{job.title}</h3>
          <Markdown>{job.description}</Markdown>
        </div>
      </Dialog>

      <Dialog
        open={showClearAll}
        onClose={() => !clearingAll && setShowClearAll(false)}
        title="Clear all candidates"
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-(--muted-foreground)">
            Remove all candidates from this job? This will empty the leaderboard and delete uploaded
            CVs and evaluations for this job.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowClearAll(false)}
              disabled={clearingAll}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmClearAll}
              loading={clearingAll}
            >
              <Trash2 size={14} />
              Clear all
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={!!candidateToDelete} onClose={handleCancelDelete} title="Delete CV" size="sm">
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-(--muted-foreground)">
            Delete{" "}
            <span className="font-semibold text-(--foreground)">{candidateToDelete?.name}</span>{" "}
            from this job? This will remove the CV and its evaluation from the leaderboard.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancelDelete}
              disabled={!!deletingId}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              loading={!!deletingId}
            >
              <Trash2 size={14} />
              Delete CV
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
