import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";

export const CATEGORIES = ["skills", "experience", "education", "domain_fit"];

export const CATEGORY_META = {
  skills: { label: "Skills", shortLabel: "Skills", radarLabel: "Skills" },
  experience: { label: "Experience", shortLabel: "Exp.", radarLabel: "Experience" },
  education: { label: "Education", shortLabel: "Edu.", radarLabel: "Education" },
  domain_fit: { label: "Domain Fit", shortLabel: "Domain", radarLabel: "Domain Fit" },
};

export const REQUIREMENT_MATCH_META = {
  met: {
    label: "Met",
    icon: CheckCircle2,
    color: "var(--success-strong)",
    className: "met",
  },
  partial: {
    label: "Partial",
    icon: MinusCircle,
    color: "var(--warning)",
    className: "partial",
  },
  unmet: {
    label: "Not met",
    icon: XCircle,
    color: "var(--destructive-strong)",
    className: "unmet",
  },
};

export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function avatarColor(name = "") {
  const colors = ["#b8a2f2", "#8577ff", "#6b69ff", "#a392ff", "#3653dc"];
  const sum = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[sum % colors.length];
}
