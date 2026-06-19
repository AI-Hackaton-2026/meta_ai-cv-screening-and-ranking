export const INTERVIEW_DURATIONS = [30, 45, 60, 90];

export function buildInterviewDefaults(candidate, jobTitle) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  return {
    email: candidate?.email || inferredDemoEmail(candidate?.name),
    date: formatInputDate(tomorrow),
    time: "10:00",
    duration: 45,
    format: "online",
    location: "",
    interviewer: "",
    message: `Thank you for your interest in the ${jobTitle || "open"} position. We were impressed by your background and would like to invite you to an interview.`,
  };
}

export function getLocationCopy(format) {
  return format === "online"
    ? {
        label: "Meeting link",
        placeholder: "https://meet.google.com/...",
        inputType: "url",
      }
    : {
        label: "Location",
        placeholder: "e.g. Symphony Sarajevo, meeting room 3",
        inputType: "text",
      };
}

export function isInterviewFormValid(form) {
  return Boolean(
    form.email.trim() &&
      form.date &&
      form.time &&
      form.location.trim() &&
      form.message.trim() &&
      (form.format !== "online" || isValidUrl(form.location)),
  );
}

function inferredDemoEmail(name = "") {
  const localPart = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/(^\.|\.$)/g, "");
  return localPart ? `${localPart}@email.com` : "";
}

function formatInputDate(value) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidUrl(value) {
  try {
    return Boolean(new URL(value.trim()));
  } catch {
    return false;
  }
}
