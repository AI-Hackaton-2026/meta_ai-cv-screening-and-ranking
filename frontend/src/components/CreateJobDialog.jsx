import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Sparkles, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SparkleIcon } from "@/components/icons";
import { useCreateJob } from "@/lib/queries";
import { apiErrorMessage } from "@/lib/api";

export function CreateJobDialog({ open, onClose }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { mutateAsync: createJob, isPending } = useCreateJob();
  const trimmedDescription = description.trim();
  const isValid = title.trim().length > 0 && trimmedDescription.length >= 10;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValid) return;
    try {
      const job = await createJob({ title: title.trim(), description: trimmedDescription });
      toast.success("Job created! Extracting requirements…");
      onClose();
      setTitle("");
      setDescription("");
      navigate(`/jobs/${job.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to create job. Is the backend running?"));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create a new job"
      size="md"
      bodyClassName="mh-modal-body"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="mh-modal-subtitle">
          Claude will read the description and extract requirements automatically.
        </p>
          <Field
            label="Job title"
            icon={<Type size={14} strokeWidth={2.25} />}
            hint="Shown on the leaderboard"
            required
          >
            <input
              autoFocus
              className="mh-input"
              placeholder="e.g. Senior Full-Stack Engineer"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </Field>

          <Field
            label="Job description"
            icon={<FileText size={14} strokeWidth={2.25} />}
            hint={`${trimmedDescription.length}/10 chars min`}
            required
          >
            <textarea
              className="mh-textarea mh-job-desc-input"
              placeholder="Paste the full job description here — responsibilities, must-have skills, nice-to-haves, and any context about the team."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </Field>

          <div className="mh-ai-hint">
            <SparkleIcon size={18} className="mt-0.5 shrink-0" />
            <p>
              On create, MetaHire extracts <strong>must-have</strong> and{" "}
              <strong>nice-to-have</strong> requirements and suggests scoring weights.
            </p>
          </div>

          <div className="mh-modal-foot">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending} disabled={!isValid}>
              {!isPending && <Sparkles size={15} />}
              Create job
            </Button>
          </div>
      </form>
    </Dialog>
  );
}

function Field({ label, icon, hint, required, children }) {
  return (
    <div className="mh-field">
      <div className="mh-field-head">
        <label className="mh-field-label">
          <span className="text-(--primary)">{icon}</span>
          {label}
          {required && <span className="text-(--primary)">*</span>}
        </label>
        {hint && <span className="mh-field-hint">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
