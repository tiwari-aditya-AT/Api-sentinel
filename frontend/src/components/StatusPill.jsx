const TONE_CLASS = {
  up: "status-up",
  down: "status-down",
  warning: "status-warning",
  neutral: "status-neutral",
};

export default function StatusPill({ tone = "neutral", children }) {
  return (
    <span className={`status-pill ${TONE_CLASS[tone] ?? TONE_CLASS.neutral}`}>
      {children}
    </span>
  );
}
