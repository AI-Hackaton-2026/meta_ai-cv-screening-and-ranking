import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { ScheduleInterviewForm } from "@/components/interview/ScheduleInterviewForm";
import {
  buildInterviewDefaults,
  getLocationCopy,
  isInterviewFormValid,
} from "@/components/interview/interviewFormState";

export function ScheduleInterviewDialog({ open, candidate, jobTitle, onClose, onSend, sending }) {
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);
  const defaults = useMemo(() => buildInterviewDefaults(candidate, jobTitle), [candidate, jobTitle]);
  const [form, setForm] = useState(defaults);

  useEffect(() => {
    if (!open) return;
    setForm(defaults);
  }, [defaults, open]);

  if (!open || !candidate) return null;

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const updateFormat = (format) => setForm((current) => ({ ...current, format, location: "" }));
  const locationCopy = getLocationCopy(form.format);
  const isValid = isInterviewFormValid(form);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isValid || sending) return;
    await onSend?.({ ...form, timezone });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Schedule interview"
      size="lg"
      className="mh-interview-modal"
      bodyClassName="mh-modal-body"
    >
      <ScheduleInterviewForm
        candidate={candidate}
        jobTitle={jobTitle}
        form={form}
        timezone={timezone}
        locationCopy={locationCopy}
        isValid={isValid}
        sending={sending}
        onClose={onClose}
        onSubmit={handleSubmit}
        onFieldChange={update}
        onFormatChange={updateFormat}
      />
    </Dialog>
  );
}
