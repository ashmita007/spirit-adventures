"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Loader2 } from "lucide-react";

export default function LoginForm() {
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Only allow redirects back into the owner portal or CRM (no open redirect)
  const rawNext = params.get("next") || "";
  const safeNext = /^\/(owner|crm)(\/|$|\?)/.test(rawNext) && !/^\/owner\/login/.test(rawNext) ? rawNext : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message || "Sign in failed. Please try again.");
        return;
      }
      const me = json.data || {};
      // Sales reps can't open the owner portal; send everyone somewhere they can use
      let dest = safeNext || me.home || "/owner";
      if (dest.startsWith("/owner") && !me.is_staff) dest = "/crm";
      window.location.href = dest;
    } catch {
      setError("Can't reach the server. Check that the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="sa-3d-card w-full max-w-sm !rounded-3xl p-7 sm:p-8"
      aria-labelledby="owner-login-title"
    >
      <div className="mx-auto mb-5 flex w-fit items-center justify-center rounded-2xl border-2 border-[#083D68] bg-white px-4 py-2 shadow-[0_3px_0_#083D68]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo.png" alt="Spirit Adventures" className="h-9 w-auto" />
      </div>
      <h1 id="owner-login-title" className="text-center font-display text-2xl font-black text-[#062c4a]">
        Team sign in
      </h1>
      <p className="mt-1 mb-6 text-center text-sm text-slate-600">Owner portal and sales CRM, one login.</p>

      <label htmlFor="owner-username" className="block text-xs font-bold text-[#062c4a]">Email</label>
      <input
        id="owner-username"
        type="email"
        inputMode="email"
        autoComplete="username"
        required
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        className="sa-3d-input mt-1.5 mb-4 w-full px-3.5 py-2.5 text-base sm:text-sm min-h-[44px]"
      />

      <label htmlFor="owner-password" className="block text-xs font-bold text-[#062c4a]">Password</label>
      <input
        id="owner-password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="sa-3d-input mt-1.5 w-full px-3.5 py-2.5 text-base sm:text-sm min-h-[44px]"
      />

      {error && (
        <p role="alert" className="mt-4 rounded-xl border-2 border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="sa-3d-btn sa-3d-primary mt-6 flex w-full !py-3 text-sm font-extrabold min-h-[46px] disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
        {loading ? "Signing in…" : "Sign in"}
      </button>
      <p className="mt-4 text-center text-[11px] text-slate-400">
        No account yet? Ask your manager to add you in the CRM Team tab.
      </p>
    </form>
  );
}
