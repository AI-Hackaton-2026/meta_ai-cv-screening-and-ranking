export function CandidateSectionHead({ icon, title, right }) {
  return (
    <div className="mh-sec-head">
      <p className="mh-sec-title">
        {icon}
        {title}
      </p>
      {right && <span className="mh-section-right">{right}</span>}
    </div>
  );
}
