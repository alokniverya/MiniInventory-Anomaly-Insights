import { useState } from "react";
import { login, register } from "../api";

export default function Login({ onLoggedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) {
        await register(email, password);
      }
      const token = await login(email, password);
      localStorage.setItem("token", token);
      onLoggedIn();
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 420 }}>
      <div className="card">
        <h2>{isRegister ? "Create account" : "Sign in"}</h2>
        <form onSubmit={handleSubmit}>
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={busy}>
            {busy ? "..." : isRegister ? "Register & sign in" : "Sign in"}
          </button>
        </form>
        <button
          className="secondary"
          onClick={() => setIsRegister((v) => !v)}
          style={{ marginLeft: 10 }}
        >
          {isRegister ? "Have an account? Sign in" : "New here? Register"}
        </button>
      </div>
    </div>
  );
}
