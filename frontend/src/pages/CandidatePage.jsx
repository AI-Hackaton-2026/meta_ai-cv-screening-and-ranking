import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { ScheduleInterviewDialog } from "@/components/ScheduleInterviewDialog";
import {
  CandidateEvaluation,
  CandidateHeader,
  CvPreview,
} from "@/components/candidate/CandidateSections";
import { useCandidate, useJob, useRescoreForJob, useScheduleInterview } from "@/lib/queries";
import { apiErrorMessage } from "@/lib/api";

export default function CandidatePage() {
  const { id } = useParams();
  const candidateId = Number(id);
  const navigate = useNavigate();
  const { data: candidate, isLoading } = useCandidate(candidateId);
  const { data: job } = useJob(candidate?.job_id);
  const { mutateAsync: rescore, isPending: rescoring } = useRescoreForJob(candidate?.job_id);
  const { mutateAsync: scheduleInterview, isPending: schedulingInterview } =
    useScheduleInterview(candidateId);
  const [showCvPreview, setShowCvPreview] = useState(false);
  const [showInterviewDialog, setShowInterviewDialog] = useState(false);

  const evaluation = candidate?.evaluation;
  const reqMap = useMemo(
    () =>
      Object.fromEntries(
        (job?.requirements ?? []).map((requirement) => [requirement.id, requirement])
      ),
    [job?.requirements]
  );

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else if (candidate?.job_id) {
      navigate(`/jobs/${candidate.job_id}`);
    } else {
      navigate("/");
    }
  };

  const handleRescore = async () => {
    if (!candidate?.job_id) return;

    try {
      await rescore(candidateId);
      toast.success("Rescore queued. Results will update shortly.");
      navigate(`/jobs/${candidate.job_id}`, { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Rescore failed."));
    }
  };

  const handleSendInvitation = async (payload) => {
    try {
      await scheduleInterview(payload);
      setShowInterviewDialog(false);
      toast.success("Interview invitation sent.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to send interview invitation."));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-[var(--muted-foreground)]">
        <Loader2 size={20} className="animate-spin" />
        <span className="text-sm">Loading candidate...</span>
      </div>
    );
  }

  if (!candidate) {
    return <p className="text-sm text-[var(--muted-foreground)]">Candidate not found.</p>;
  }

  return (
    <div className="mh-page">
      <button className="mh-btn mh-btn-ghost mh-btn-sm mh-back-btn" onClick={handleBack}>
        <ArrowLeft size={16} />
        Back to leaderboard
      </button>

      <CandidateHeader
        candidate={candidate}
        evaluation={evaluation}
        candidateId={candidateId}
        showCvPreview={showCvPreview}
        setShowCvPreview={setShowCvPreview}
        setShowInterviewDialog={setShowInterviewDialog}
        handleRescore={handleRescore}
        rescoring={rescoring}
      />

      <ScheduleInterviewDialog
        open={showInterviewDialog}
        candidate={candidate}
        jobTitle={job?.title}
        onClose={() => setShowInterviewDialog(false)}
        onSend={handleSendInvitation}
        sending={schedulingInterview}
      />

      {showCvPreview && candidate.has_cv_preview && (
        <CvPreview candidate={candidate} candidateId={candidateId} />
      )}

      {candidate.status === "error" && (
        <Card className="mb-5 border-red-200 bg-red-50">
          <p className="text-sm text-red-700">
            <strong>Scoring error:</strong> {candidate.error ?? "Unable to evaluate this CV."}
          </p>
        </Card>
      )}

      {!evaluation ? (
        <Card>
          <p className="text-sm text-[var(--muted-foreground)]">Evaluation is not available yet.</p>
        </Card>
      ) : (
        <CandidateEvaluation evaluation={evaluation} reqMap={reqMap} />
      )}
    </div>
  );
}
