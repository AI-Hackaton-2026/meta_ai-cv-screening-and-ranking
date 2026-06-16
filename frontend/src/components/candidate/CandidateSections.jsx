import {
  CalendarDays,
  Download,
  Eye,
  FileText,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { CandidateSectionHead } from "@/components/candidate/CandidateSectionHead";
import { CategoryScores } from "@/components/candidate/CategoryScores";
import { EvaluationOverview } from "@/components/candidate/CandidateScoreSections";
import { RequirementChecklist } from "@/components/candidate/RequirementChecklist";
import { StrengthsGaps } from "@/components/candidate/StrengthsGaps";
import { avatarColor, initials } from "@/lib/domain";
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
      <CandidateSectionHead icon={<FileText size={15} />} title="CV preview" />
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
      <EvaluationOverview evaluation={evaluation} />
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
