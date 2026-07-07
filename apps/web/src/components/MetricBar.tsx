interface MetricBarProps {
  label: string
  value?: number
}

export function MetricBar({ label, value }: MetricBarProps) {
  const safeValue = typeof value === "number" ? Math.max(0, Math.min(100, value)) : undefined
  return (
    <div className="metric">
      <div className="metric-row">
        <span>{label}</span>
        <strong>{safeValue === undefined ? "n/a" : `${Math.round(safeValue)}%`}</strong>
      </div>
      <div className="track">
        <div className="fill" style={{ width: `${safeValue ?? 0}%` }} />
      </div>
    </div>
  )
}
