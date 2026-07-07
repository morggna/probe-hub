import { FormEvent, useEffect, useMemo, useState } from "react"
import { Plus, RefreshCw, Trash2 } from "lucide-react"
import { createSource, deleteSource, listAdapters, listSources, refreshSource, type AdapterMeta, type SourceView } from "../lib/api"

const defaultMapping = JSON.stringify({
  rootPath: "$.nodes",
  fieldMap: {
    id: "$.id",
    name: "$.name",
    status: "$.status",
    cpuPercent: "$.cpu",
    memoryPercent: "$.memory",
    diskPercent: "$.disk"
  },
  statusRules: {
    online: ["online", "up"],
    warning: ["warning", "degraded"],
    offline: ["offline", "down"]
  }
}, null, 2)

export function SourcesPage() {
  const [sources, setSources] = useState<SourceView[]>([])
  const [adapters, setAdapters] = useState<AdapterMeta[]>([])
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    Promise.all([listSources(), listAdapters()])
      .then(([nextSources, nextAdapters]) => {
        setSources(nextSources)
        setAdapters(nextAdapters)
        setError(null)
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load sources"))
  }, [version])

  async function remove(id: string) {
    await deleteSource(id)
    setVersion((value) => value + 1)
  }

  async function refresh(id: string) {
    await refreshSource(id)
    setVersion((value) => value + 1)
  }

  return (
    <div className="admin-grid">
      <section className="source-list">
        <div className="section-head">
          <h2>Sources</h2>
          <span>{sources.length}</span>
        </div>
        {error ? <div className="error-line">{error}</div> : null}
        {sources.map((source) => (
          <article className="source-row" key={source.id}>
            <div>
              <strong>{source.name}</strong>
              <span>{source.adapterType} · {source.baseUrl}</span>
            </div>
            <div className="row-actions">
              <button className="icon-button mini" type="button" title="Refresh" onClick={() => refresh(source.id)}><RefreshCw size={15} /></button>
              <button className="icon-button mini danger" type="button" title="Delete" onClick={() => remove(source.id)}><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </section>
      <SourceForm adapters={adapters} onCreated={() => setVersion((value) => value + 1)} />
    </div>
  )
}

function SourceForm({ adapters, onCreated }: { adapters: AdapterMeta[]; onCreated: () => void }) {
  const [adapterType, setAdapterType] = useState("beszel")
  const [name, setName] = useState("")
  const [baseUrl, setBaseUrl] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [serverIds, setServerIds] = useState("")
  const [shareToken, setShareToken] = useState("")
  const [genericJson, setGenericJson] = useState(defaultMapping)
  const [error, setError] = useState<string | null>(null)

  const adapterOptions = useMemo(() => adapters.length > 0 ? adapters : [
    { type: "beszel", displayName: "Beszel", schemaVersion: 1, secretFields: ["password"] },
    { type: "dstatus", displayName: "DStatus", schemaVersion: 1, secretFields: ["shareToken"] },
    { type: "generic-json", displayName: "Generic JSON", schemaVersion: 1, secretFields: ["headers"] }
  ], [adapters])

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const parsedGeneric = adapterType === "generic-json" ? JSON.parse(genericJson) : null
      const settings = adapterType === "beszel"
        ? { email, collection: "systems", includePaused: false }
        : adapterType === "dstatus"
          ? { serverIds: serverIds.split(",").map((item) => item.trim()).filter(Boolean), pathTemplate: "/stats/{serverId}/data" }
          : {
              endpointPath: "/",
              method: "GET",
              ...parsedGeneric
            }
      const secrets = adapterType === "beszel"
        ? { password }
        : adapterType === "dstatus" && shareToken
          ? { shareToken }
          : {}

      await createSource({
        name,
        adapterType,
        baseUrl,
        groupId: "default",
        enabled: true,
        refreshIntervalSeconds: 60,
        authMode: Object.keys(secrets).length > 0 ? "secret" : "none",
        settings,
        secrets
      })
      setName("")
      setBaseUrl("")
      setPassword("")
      setShareToken("")
      setServerIds("")
      setError(null)
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create source")
    }
  }

  return (
    <section className="source-editor">
      <div className="section-head">
        <h2>Add Source</h2>
        <Plus size={18} />
      </div>
      <form className="source-form" onSubmit={submit}>
        {error ? <div className="error-line">{error}</div> : null}
        <label><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <label><span>Type</span><select value={adapterType} onChange={(event) => setAdapterType(event.target.value)}>{adapterOptions.map((adapter) => <option key={adapter.type} value={adapter.type}>{adapter.displayName}</option>)}</select></label>
        <label><span>URL</span><input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://panel.example.com" required /></label>
        {adapterType === "beszel" ? (
          <>
            <label><span>Email</span><input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          </>
        ) : null}
        {adapterType === "dstatus" ? (
          <>
            <label><span>Server IDs</span><input value={serverIds} onChange={(event) => setServerIds(event.target.value)} placeholder="server1,server2" /></label>
            <label><span>Share Token</span><input value={shareToken} onChange={(event) => setShareToken(event.target.value)} /></label>
          </>
        ) : null}
        {adapterType === "generic-json" ? (
          <label><span>Mapping JSON</span><textarea value={genericJson} onChange={(event) => setGenericJson(event.target.value)} rows={14} /></label>
        ) : null}
        <button className="primary" type="submit">Save Source</button>
      </form>
    </section>
  )
}
