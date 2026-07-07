import { ExternalLink } from "lucide-react"
import type { NormalizedNode } from "@probe-hub/shared"

function formatRate(value?: number) {
  if (value === undefined) return "n/a"
  if (value > 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB/s`
  if (value > 1024) return `${(value / 1024).toFixed(1)} KB/s`
  return `${Math.round(value)} B/s`
}

function metricPercent(value?: number) {
  if (value === undefined) return "n/a"
  return `${Math.round(value * 100) / 100}%`
}

function barWidth(value?: number) {
  return `${Math.max(0, Math.min(100, value ?? 0))}%`
}

export function NodeCard({ node }: { node: NormalizedNode }) {
  return (
    <article className={`server-row ${node.status}`}>
      <div className="server-name">
        <strong>{node.name}</strong>
        <span className="status-dot" title={node.status} />
      </div>
      <div className="server-metrics">
        <ServerMetric label="CPU" value={metricPercent(node.metrics.cpuPercent)} width={barWidth(node.metrics.cpuPercent)} />
        <ServerMetric label="Mem" value={metricPercent(node.metrics.memoryPercent)} width={barWidth(node.metrics.memoryPercent)} />
        <ServerMetric label="STG" value={metricPercent(node.metrics.diskPercent)} width={barWidth(node.metrics.diskPercent)} />
        <ServerMetric label="Upload" value={formatRate(node.metrics.networkOutBytesPerSecond)} width="0%" />
        <ServerMetric label="Download" value={formatRate(node.metrics.networkInBytesPerSecond)} width="0%" />
      </div>
      {node.originalUrl ? (
        <a className="row-link" href={node.originalUrl} target="_blank" rel="noreferrer" aria-label="Open source" title="Open source">
          <ExternalLink size={14} />
        </a>
      ) : null}
    </article>
  )
}

function ServerMetric({ label, value, width }: { label: string; value: string; width: string }) {
  return (
    <div className="server-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <i><b style={{ width }} /></i>
    </div>
  )
}
