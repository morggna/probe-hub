import { Activity, Database, LayoutDashboard, LogIn, LogOut, RefreshCw } from "lucide-react"
import { useEffect, useState } from "react"
import { DashboardPage } from "./pages/DashboardPage"
import { LoginPage } from "./pages/LoginPage"
import { SourcesPage } from "./pages/SourcesPage"
import { getMe, logout, type User } from "./lib/api"

type Page = "dashboard" | "sources" | "login"

export function App() {
  const [page, setPage] = useState<Page>("dashboard")
  const [user, setUser] = useState<User | null>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    getMe()
      .then((res) => setUser(res.user))
      .finally(() => setLoadingUser(false))
  }, [])

  async function handleLogout() {
    await logout()
    setUser(null)
    setPage("dashboard")
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setPage("dashboard")}>
          <span className="brand-kicker">HOME</span>
          <span className="brand-name">ProbeHub</span>
        </button>
        <nav className="nav">
          <button className={page === "dashboard" ? "active" : ""} type="button" onClick={() => setPage("dashboard")}>
            <LayoutDashboard size={17} />
            <span>Home</span>
          </button>
          <button className={page === "sources" ? "active" : ""} type="button" onClick={() => setPage(user ? "sources" : "login")}>
            <Database size={17} />
            <span>Sources</span>
          </button>
          <button type="button" onClick={() => setPage("dashboard")}>
            <Activity size={17} />
            <span>Service</span>
          </button>
        </nav>
        <div className="actions">
          <div className="top-status"><span className="tiny-dot" /> Static</div>
          <button className="icon-button" type="button" aria-label="Refresh" title="Refresh" onClick={() => setRefreshKey((key) => key + 1)}>
            <RefreshCw size={17} />
          </button>
          {!loadingUser && user ? (
            <button className="icon-button" type="button" aria-label="Logout" title={user.email} onClick={handleLogout}>
              <LogOut size={17} />
            </button>
          ) : (
            <button className="icon-button" type="button" aria-label="Login" title="Login" onClick={() => setPage("login")}>
              <LogIn size={17} />
            </button>
          )}
        </div>
      </header>
      <main>
        {page === "dashboard" && <DashboardPage refreshKey={refreshKey} />}
        {page === "login" && <LoginPage onLogin={(nextUser) => { setUser(nextUser); setPage("sources") }} />}
        {page === "sources" && (user ? <SourcesPage /> : <LoginPage onLogin={(nextUser) => { setUser(nextUser); setPage("sources") }} />)}
      </main>
    </div>
  )
}
