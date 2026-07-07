import { Cpu, ExternalLink, HardDrive, MemoryStick, RadioTower } from "lucide-react"
import type { NormalizedNode } from "@probe-hub/shared"
import { MetricBar } from "./MetricBar"

function formatRate(value?: number) {
  if (value === undefined) return "n/a"
  if (value > 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB/s`
  if (value > 1024) return `${(value / 1024).toFixed(1)} KB/s`
  return `${Math.round(value)} B/s`
}

export function NodeCard({ node }: { node: NormalizedNode }) {
  return (
    <article className={`node-card ${node.status}`}>
      <div className="node-head">
        <div>
          <div className="node-title">{node.name}</div>
          <div className="node-meta">{node.labels.join(" · ") || node.adapterType}</div>
        </div>
        <div className="node-actions">
          {node.originalUrl ? (
            <a className="icon-button mini" href={node.originalUrl} target="_blank" rel="noreferrer" aria-label="Open source" title="Open source">
              <ExternalLink size={15} />
            </a>
          ) : null}
          <span className="status-dot" title={node.status} />
        </div>
      </div>
      <div className="metric-grid">
        <MetricBar label="CPU" value={node.metrics.cpuPercent} />
        <MetricBar label="RAM" value={node.metrics.memoryPercent} />
        <MetricBar label="Disk" value={node.metrics.diskPercent} />
      </div>
      <div className="node-stats">
        <span><Cpu size={14} />{node.metrics.cpuPercent === undefined ? "n/a" : `${Math.round(node.metrics.cpuPercent)}%`}</span>
        <span><MemoryStick size={14} />{node.metrics.memoryPercent === undefined ? "n/a" : `${Math.round(node.metrics.memoryPercent)}%`}</span>
        <span><HardDrive size={14} />{node.metrics.diskPercent === undefined ? "n/a" : `${Math.round(node.metrics.diskPercent)}%`}</span>
        <span><RadioTower size={14} />{formatRate(node.metrics.networkInBytesPerSecond)} / {formatRate(node.metrics.networkOutBytesPerSecond)}</span>
      </div>
      {node.updatedAt ? <div className="updated">Updated {new Date(node.updatedAt).toLocaleString()}</div> : null}
    </article>
  )
}
