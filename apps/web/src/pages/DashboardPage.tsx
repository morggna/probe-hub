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

  const allNodes = dashboard.groups.flatMap((group) => group.sources.flatMap((source) => source.nodes))
  const activeSources = dashboard.groups.reduce((count, group) => count + group.sources.length, 0)
  const issueNodes = dashboard.summary.warningNodes + dashboard.summary.offlineNodes

  return (
    <div className="dashboard-frame">
      <div className="page-title">
        <span>DASHBOARD</span>
        <h1>Home</h1>
      </div>

      <section className="hero-grid">
        <article className="wide-card">
          <div className="wide-main">
            <h2>Probe Sources</h2>
            <div className="wide-metrics">
              <WideMetric label="Active" value={activeSources} />
              <WideMetric label="Total" value={dashboard.summary.totalSources} />
              <WideMetric label="Nodes" value={dashboard.summary.totalNodes} />
            </div>
          </div>
          <span className="wide-note">{dashboard.summary.totalSources} hubs</span>
          <span className="wide-visual" aria-hidden="true" />
        </article>
        <article className="wide-card">
          <div className="wide-main">
            <h2>Server Nodes</h2>
            <div className="wide-metrics">
              <WideMetric label="Online" value={dashboard.summary.onlineNodes} />
              <WideMetric label="Issues" value={issueNodes} />
              <WideMetric label="Unknown" value={dashboard.summary.unknownNodes} />
            </div>
          </div>
          <span className="wide-note">{dashboard.summary.totalNodes} nodes</span>
          <span className="wide-visual" aria-hidden="true" />
        </article>
      </section>

      <section className="compact-section">
        <h2>Status</h2>
        <div className="subscription-grid">
          <SummaryItem label="Online" value={dashboard.summary.onlineNodes} total={dashboard.summary.totalNodes} color="green" />
          <SummaryItem label="Warning" value={dashboard.summary.warningNodes} total={dashboard.summary.totalNodes} color="amber" />
          <SummaryItem label="Offline" value={dashboard.summary.offlineNodes} total={dashboard.summary.totalNodes} color="red" />
          <SummaryItem label="Unknown" value={dashboard.summary.unknownNodes} total={dashboard.summary.totalNodes} color="blue" />
        </div>
      </section>

      {dashboard.groups.map((group) => (
        <section className="compact-section" key={group.id}>
          <div className="section-head">
            <h2>{group.name === "Default" ? "Servers" : group.name}</h2>
            <span>{group.sources.length} sources</span>
          </div>
          {group.sources.length === 0 ? (
            <div className="server-empty">
              <strong>No sources yet</strong>
              <span>Add Beszel, DStatus, or Generic JSON in Sources.</span>
            </div>
          ) : null}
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
              <div className="server-grid">
                {source.nodes.length === 0 ? <div className="server-empty compact">No nodes returned</div> : source.nodes.map((node) => <NodeCard key={node.id} node={node} />)}
              </div>
            </div>
          ))}
        </section>
      ))}

      {allNodes.length === 0 && dashboard.summary.totalSources > 0 ? (
        <section className="compact-section">
          <h2>Servers</h2>
          <div className="server-empty">
            <strong>Waiting for snapshots</strong>
            <span>Refresh a source to populate server rows.</span>
          </div>
        </section>
      ) : null}
    </div>
  )
}

function WideMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="wide-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function SummaryItem({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const width = total > 0 ? Math.round((value / total) * 100) : 0

  return (
    <div className="summary-card">
      <div className="summary-head">
        <strong>{label}</strong>
        <span>{total} |</span>
      </div>
      <div className="summary-label">Nodes</div>
      <div className="summary-value">
        <strong>{value}</strong>
        <span>nodes</span>
      </div>
      <div className="thin-track"><i className={color} style={{ width: `${width}%` }} /></div>
    </div>
  )
}
