import { AlertTriangle, CheckCircle2, CircleHelp, ServerOff } from "lucide-react"
import { useEffect, useState } from "react"
import type { DashboardPayload } from "@probe-hub/shared"
import { NodeCard } from "../components/NodeCard"
import { getDashboard } from "../lib/api"

export function DashboardPage({ refreshKey }: { refreshKey: number }) {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getDashboard()
      .then((payload) => { setDashboard(payload); setError(null) })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
  }, [refreshKey])

  if (error) return <section className="empty-state">{error}</section>
  if (!dashboard) return <section className="empty-state">Loading</section>

  return (
    <div className="dashboard">
      <section className="summary-band">
        <SummaryItem icon={<CheckCircle2 size={18} />} label="Online" value={dashboard.summary.onlineNodes} tone="good" />
        <SummaryItem icon={<AlertTriangle size={18} />} label="Warning" value={dashboard.summary.warningNodes} tone="warn" />
        <SummaryItem icon={<ServerOff size={18} />} label="Offline" value={dashboard.summary.offlineNodes} tone="bad" />
        <SummaryItem icon={<CircleHelp size={18} />} label="Unknown" value={dashboard.summary.unknownNodes} tone="unknown" />
        <div className="summary-item">
          <span>Sources</span>
          <strong>{dashboard.summary.totalSources}</strong>
        </div>
        <div className="summary-item">
          <span>Nodes</span>
          <strong>{dashboard.summary.totalNodes}</strong>
        </div>
      </section>

      {dashboard.groups.map((group) => (
        <section className="group-section" key={group.id}>
          <div className="section-head">
            <h2>{group.name}</h2>
            <span>{group.sources.length} sources</span>
          </div>
          {group.sources.length === 0 ? <div className="empty-line">No sources</div> : null}
          {group.sources.map((source) => (
            <div className="source-block" key={source.id}>
              <div className="source-head">
                <div>
                  <h3>{source.name}</h3>
                  <span>{source.adapterType}{source.stale ? " · stale" : ""}</span>
                </div>
                <span className={`pill ${source.status}`}>{source.status}</span>
              </div>
              {source.error ? <div className="error-line">{source.error}</div> : null}
              <div className="nodes-grid">
                {source.nodes.length === 0 ? <div className="empty-line">No nodes</div> : source.nodes.map((node) => <NodeCard key={node.id} node={node} />)}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

function SummaryItem({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className={`summary-item ${tone}`}>
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
