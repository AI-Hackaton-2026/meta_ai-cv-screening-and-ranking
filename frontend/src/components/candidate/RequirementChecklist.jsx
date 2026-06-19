import { ListChecks } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { CandidateSectionHead } from "@/components/candidate/CandidateSectionHead";
import { REQUIREMENT_MATCH_META } from "@/lib/domain";

export function RequirementChecklist({ matches, reqMap, metCount, totalMatches }) {
  return (
    <Card className="mh-candidate-section">
      <CandidateSectionHead
        icon={<ListChecks size={15} />}
        title="Requirement checklist"
        right={`${metCount}/${totalMatches} met`}
      />
      <div className="mh-req-list">
        {matches.map((match, index) => (
          <RequirementMatchCard
            key={`${match.requirement_id}-${index}`}
            match={match}
            requirement={reqMap[match.requirement_id]}
          />
        ))}
      </div>
    </Card>
  );
}

function RequirementMatchCard({ match, requirement }) {
  const meta = REQUIREMENT_MATCH_META[match.status] ?? REQUIREMENT_MATCH_META.unmet;
  const ReqIcon = meta.icon;

  return (
    <div className={`mh-reqcard ${meta.className}`}>
      <ReqIcon size={20} style={{ color: meta.color, marginTop: 1 }} />
      <div className="min-w-0 flex-1">
        <div className="mh-req-title-row">
          <span className="mh-req-title">
            {requirement?.text ?? `Requirement #${match.requirement_id}`}
          </span>
          {requirement && (
            <Badge variant="muted">
              {requirement.kind === "must_have" ? "Must-have" : "Nice-to-have"}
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
}
