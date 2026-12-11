export default function SummaryCard({ label, value, hint }) {
  return (
    <div className="card summary-card">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  )
}
