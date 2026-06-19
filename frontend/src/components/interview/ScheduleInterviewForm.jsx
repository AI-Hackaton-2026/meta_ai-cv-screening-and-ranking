import { CalendarDays, Clock3, Eye, Mail, MapPin, Send, UserRound, Video } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { INTERVIEW_DURATIONS } from "@/components/interview/interviewFormState";

export function ScheduleInterviewForm({
  candidate,
  jobTitle,
  form,
  timezone,
  locationCopy,
  isValid,
  sending,
  onClose,
  onSubmit,
  onFieldChange,
  onFormatChange,
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <p className="mh-modal-subtitle">Prepare an invitation for {candidate.name}.</p>
      <Field label="Candidate email" icon={<Mail size={14} />} required>
        <input
          autoFocus
          className="mh-input"
          type="email"
          value={form.email}
          onChange={(event) => onFieldChange("email", event.target.value)}
          placeholder="candidate@example.com"
          required
        />
      </Field>

      <div className="mh-interview-grid">
        <Field label="Interview date" icon={<CalendarDays size={14} />} required>
          <input
            className="mh-input"
            type="date"
            value={form.date}
            onChange={(event) => onFieldChange("date", event.target.value)}
            required
          />
        </Field>
        <Field label="Start time" icon={<Clock3 size={14} />} required>
          <input
            className="mh-input"
            type="time"
            value={form.time}
            onChange={(event) => onFieldChange("time", event.target.value)}
            required
          />
        </Field>
      </div>

      <div className="mh-interview-grid">
        <Field label="Recruiter timezone" icon={<Clock3 size={14} />}>
          <input className="mh-input" value={timezone} readOnly />
        </Field>
        <Field label="Duration" icon={<Clock3 size={14} />}>
          <select
            className="mh-input"
            value={form.duration}
            onChange={(event) => onFieldChange("duration", Number(event.target.value))}
          >
            {INTERVIEW_DURATIONS.map((duration) => (
              <option key={duration} value={duration}>
                {duration} minutes
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Format" icon={<Video size={14} />} required>
        <div className="mh-format-options">
          <FormatOption
            active={form.format === "online"}
            icon={<Video size={15} />}
            label="Online"
            onClick={() => onFormatChange("online")}
          />
          <FormatOption
            active={form.format === "in_person"}
            icon={<MapPin size={15} />}
            label="In person"
            onClick={() => onFormatChange("in_person")}
          />
        </div>
      </Field>

      <Field label={locationCopy.label} icon={<MapPin size={14} />} required>
        <input
          className="mh-input"
          type={locationCopy.inputType}
          value={form.location}
          onChange={(event) => onFieldChange("location", event.target.value)}
          placeholder={locationCopy.placeholder}
          required
        />
      </Field>

      <Field label="Interviewer name" icon={<UserRound size={14} />} hint="Optional">
        <input
          className="mh-input"
          value={form.interviewer}
          onChange={(event) => onFieldChange("interviewer", event.target.value)}
          placeholder="e.g. Amra Hadzic"
        />
      </Field>

      <Field label="Message" icon={<Mail size={14} />}>
        <textarea
          className="mh-textarea mh-interview-message"
          value={form.message}
          onChange={(event) => onFieldChange("message", event.target.value)}
        />
      </Field>

      <EmailPreview candidate={candidate} jobTitle={jobTitle} form={form} timezone={timezone} />

      <div className="mh-modal-foot">
        <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isValid || sending} loading={sending}>
          {!sending && <Send size={15} />}
          Send invitation
        </Button>
      </div>
    </form>
  );
}

function Field({ label, icon, hint, required, children }) {
  return (
    <div className="mh-field">
      <div className="mh-field-head">
        <label className="mh-field-label">
          <span className="text-[var(--primary)]">{icon}</span>
          {label}
          {required && <span className="text-[var(--primary)]">*</span>}
        </label>
        {hint && <span className="mh-field-hint">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function FormatOption({ active, icon, label, onClick }) {
  return (
    <button
      type="button"
      className={`mh-format-option ${active ? "is-active" : ""}`}
      onClick={onClick}
    >
      {icon}
      {label}
    </button>
  );
}

function EmailPreview({ candidate, jobTitle, form, timezone }) {
  return (
    <section className="mh-email-preview">
      <div className="mh-email-preview-head">
        <span className="mh-field-label">
          <Eye size={14} />
          Email preview
        </span>
        <span className="mh-email-preview-tag">Candidate-facing</span>
      </div>
      <div className="mh-email-preview-body">
        <p className="mh-email-line">
          <strong>To:</strong> {form.email || "Candidate email"}
        </p>
        <p className="mh-email-line">
          <strong>Subject:</strong> Interview invitation for {jobTitle || "your application"}
        </p>
        <div className="mh-email-divider" />
        <p>Hi {firstName(candidate.name)},</p>
        <p className="whitespace-pre-line">{form.message}</p>
        <div className="mh-email-details">
          <span>
            <strong>Date:</strong> {formatDate(form.date)}
          </span>
          <span>
            <strong>Time:</strong> {form.time || "Not selected"} ({timezone})
          </span>
          <span>
            <strong>Duration:</strong> {form.duration} minutes
          </span>
          <span>
            <strong>{form.format === "online" ? "Meeting link" : "Location"}:</strong>{" "}
            {form.location || "Not provided"}
          </span>
          {form.interviewer && (
            <span>
              <strong>Interviewer:</strong> {form.interviewer}
            </span>
          )}
        </div>
        <p>Best regards,</p>
        <p>MetaHire Recruitment Team</p>
      </div>
    </section>
  );
}

function firstName(name = "") {
  return name.trim().split(/\s+/)[0] || "there";
}

function formatDate(value) {
  if (!value) return "Not selected";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}
