import { ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { CandidateSectionHead } from "@/components/candidate/CandidateSectionHead";
import { CandidateRadar } from "@/components/candidate/CandidateRadar";
import { formatScore, recommendationLabel } from "@/lib/utils";

export function EvaluationOverview({ evaluation }) {
  return (
    <div className="mh-cand-grid">
      <Card className="mh-radar-card">
        <CandidateSectionHead title="Category overview" />
        <div className="mh-radar-wrap">
          <CandidateRadar scores={evaluation.category_scores} />
        </div>
      </Card>

      <div className="mh-stack mh-cand-aside">
        <EvaluationScorecard evaluation={evaluation} />
        <Card className="mh-summary-card">
          <CandidateSectionHead icon={<ClipboardList size={15} />} title="Recruiter summary" />
          <p className="mh-summary-text">{evaluation.summary}</p>
        </Card>
      </div>
    </div>
  );
}

function EvaluationScorecard({ evaluation }) {
  return (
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
  );
}
