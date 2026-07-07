import { FormEvent, useState } from "react"
import type { User } from "../lib/api"
import { login } from "../lib/api"

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState("admin@example.com")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const result = await login(email, password)
      onLogin(result.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed")
    }
  }

  return (
    <section className="form-page">
      <form className="panel" onSubmit={submit}>
        <h1>Admin Login</h1>
        {error ? <div className="error-line">{error}</div> : null}
        <label>
          <span>Email</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button className="primary" type="submit">Login</button>
      </form>
    </section>
  )
}
