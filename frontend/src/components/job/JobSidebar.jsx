import { ListChecks } from "lucide-react";
import { AscendingIcon } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { UploadZone } from "@/components/UploadZone";
import { WeightsEditor } from "@/components/WeightsEditor";

export function JobSidebar({ jobId, job, mustHave, niceToHave }) {
  return (
    <aside className="mh-stack mh-job-sidebar">
      <div className="mh-sidebar-upload-row">
        <UploadZone
          jobId={jobId}
          compact
          disabled={job.extraction_status !== "done"}
          disabledMessage={
            job.extraction_status === "error"
              ? "Requirement extraction failed."
              : "Requirements are still being extracted. Upload will unlock when the job is ready."
          }
        />
      </div>

      {(mustHave.length > 0 || niceToHave.length > 0) && (
        <Card>
          <SectionButton
            icon={<ListChecks size={15} />}
            title="Requirements"
            right={<Badge variant="muted">{mustHave.length + niceToHave.length}</Badge>}
          />
          <div className="mh-static-card-body">
            <div className="mh-requirements-scroll">
              {mustHave.length > 0 && (
                <RequirementGroup title="Must-have" requirements={mustHave} variant="default" />
              )}
              {niceToHave.length > 0 && (
                <RequirementGroup title="Nice-to-have" requirements={niceToHave} variant="muted" />
              )}
            </div>
          </div>
        </Card>
      )}

      <Card>
        <SectionButton icon={<AscendingIcon size={17} />} title="Scoring weights" />
        <div className="mh-static-card-body">
          <WeightsEditor jobId={jobId} currentWeights={job.category_weights} />
        </div>
      </Card>
    </aside>
  );
}

function SectionButton({ icon, title, right, className = "" }) {
  return (
    <div className={`mh-sec-head ${className}`}>
      <span className="mh-sec-title">
        {icon}
        {title}
      </span>
      {right}
    </div>
  );
}

function RequirementGroup({ title, requirements, variant }) {
  return (
    <div className="mh-req-group">
      <p className="mh-reqgroup-label">{title}</p>
      <div className="mh-chips mh-requirement-chips">
        {requirements.map((requirement) => (
          <Badge key={requirement.id} variant={variant} className="mh-req-chip">
            {requirement.text}
          </Badge>
        ))}
      </div>
    </div>
  );
}
