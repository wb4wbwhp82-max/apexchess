"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { useSession } from "./Providers";
import { useToast } from "./Providers";
import { api } from "@/lib/client/api";
import { PublicProfile } from "@/lib/client/types";

export function AuthModal() {
  const { authOpen, closeAuth, refresh } = useSession();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"login" | "signup">("signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api<{ profile: PublicProfile }>(
        tab === "signup" ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ username, password }),
        },
      );
      await refresh();
      closeAuth();
      showToast(tab === "signup" ? "Account created. Rating saved." : "Welcome back.");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={authOpen}
      onClose={closeAuth}
      title={tab === "signup" ? "Save your ApexChess rating" : "Log in"}
    >
      <div className="tabs">
        <button className={`tab${tab === "login" ? " active" : ""}`} onClick={() => setTab("login")} type="button">
          Log in
        </button>
        <button className={`tab${tab === "signup" ? " active" : ""}`} onClick={() => setTab("signup")} type="button">
          Sign up
        </button>
      </div>
      <p className="muted small" style={{ marginBottom: 16 }}>
        {tab === "signup"
          ? "Your guest rating comes with you. Each mode keeps its own rating."
          : "Use your username and password to load your ratings and games."}
      </p>
      <form onSubmit={submit}>
        {error && <div className="form-error">{error}</div>}
        <div className="field">
          <label htmlFor="auth-user">Username</label>
          <input
            id="auth-user"
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="ApexPlayer"
            autoComplete="username"
            maxLength={16}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="auth-pass">Password</label>
          <input
            id="auth-pass"
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={tab === "signup" ? "At least 6 characters" : "Your password"}
            autoComplete={tab === "signup" ? "new-password" : "current-password"}
            minLength={6}
            required
          />
        </div>
        <button className="btn btn-primary btn-block" style={{ height: 44, marginTop: 4 }} disabled={busy}>
          {busy ? "Please wait..." : tab === "signup" ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="small muted center" style={{ marginTop: 14 }}>
        You can keep playing as a guest at any time. Guest ratings stay in this browser.
      </p>
    </Modal>
  );
}
