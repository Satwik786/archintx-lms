import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button, ErrorBanner, TextField } from "../components/ui";
import { homeFor, useAuth } from "../lib/auth";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validatePassword = (v) =>
  v.length < 8 ? "Use at least 8 characters." : !/[A-Za-z]/.test(v) || !/\d/.test(v) ? "Include at least one letter and one number." : "";

function Shell({ title, sub, children, footer }) {
  return (
    <div className="grid min-h-screen md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-navy p-10 text-white md:flex">
        <span className="font-display text-xl font-bold">ArchintX <span className="text-white/70">LearnX</span></span>
        <div>
          <p className="font-display text-4xl font-bold leading-tight">Learn a lesson.<br />Pass the quiz.<br />See it add up.</p>
          <p className="mt-4 max-w-sm text-white/70">Courses, quizzes and progress tracking in one place.</p>
        </div>
        <span className="text-sm text-white/50">ArchintX · Ideas to Impact</span>
      </aside>
      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <span className="mb-8 block font-display text-lg font-bold text-navy md:hidden">ArchintX LearnX</span>
          <h1 className="text-2xl font-bold text-navy">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{sub}</p>
          {children}
          <p className="mt-6 text-sm text-muted">{footer}</p>
        </div>
      </main>
    </div>
  );
}

export function Login() {
  const { login, notice, clearNotice } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [f, setF] = useState({ email: "", password: "" });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const v = {};
    if (!EMAIL.test(f.email)) v.email = "Enter a valid email address.";
    if (!f.password) v.password = "Enter your password.";
    setErrs(v); setError(null);
    if (Object.keys(v).length) return;
    setBusy(true); clearNotice();
    try {
      const user = await login(f.email.trim(), f.password);
      nav(from && user.role === "student" ? from : homeFor(user), { replace: true });
    } catch (err) { setError(err); setErrs(err.fields || {}); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Sign in" sub="Welcome back. Pick up where you left off." footer={<>New here? <Link to="/register" className="font-semibold text-brand">Create an account</Link></>}>
      {notice && <div role="status" className="mb-4 rounded-md border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">{notice}</div>}
      <form onSubmit={submit} noValidate className="space-y-4">
        <ErrorBanner error={error} />
        <TextField label="Email" type="email" autoComplete="email" value={f.email} onChange={set("email")} error={errs.email} />
        <TextField label="Password" type="password" autoComplete="current-password" value={f.password} onChange={set("password")} error={errs.password} />
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
      {import.meta.env.DEV && (
        <p className="mt-6 rounded-md bg-white p-3 text-xs text-muted">Seeded demo logins — student: student@archintx.com / Student@123 · admin: admin@archintx.com / Admin@123</p>
      )}
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const v = {};
    if (f.name.trim().length < 2) v.name = "Enter your full name.";
    if (!EMAIL.test(f.email)) v.email = "Enter a valid email address.";
    const pw = validatePassword(f.password);
    if (pw) v.password = pw;
    if (f.confirm !== f.password) v.confirm = "Passwords don't match.";
    setErrs(v); setError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try { await register(f.name.trim(), f.email.trim(), f.password); nav("/", { replace: true }); }
    catch (err) { setError(err.status === 422 ? null : err); setErrs(err.fields || {}); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Create your account" sub="Free for students. Takes under a minute." footer={<>Already registered? <Link to="/login" className="font-semibold text-brand">Sign in</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <ErrorBanner error={error} />
        <TextField label="Full name" autoComplete="name" value={f.name} onChange={set("name")} error={errs.name} />
        <TextField label="Email" type="email" autoComplete="email" value={f.email} onChange={set("email")} error={errs.email} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." value={f.password} onChange={set("password")} error={errs.password} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" value={f.confirm} onChange={set("confirm")} error={errs.confirm} />
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
    </Shell>
  );
}
