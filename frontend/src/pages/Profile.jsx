import { useState } from "react";
import { Button, ErrorBanner, PageHeader, TextField, fmtDate, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { validatePassword } from "./AuthPages";

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [errs, setErrs] = useState({});
  const [errs2, setErrs2] = useState({});
  const [error, setError] = useState(null);
  const [error2, setError2] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busy2, setBusy2] = useState(false);

  async function saveName(e) {
    e.preventDefault();
    if (name.trim().length < 2) return setErrs({ name: "Enter your full name." });
    setErrs({}); setError(null); setBusy(true);
    try { setUser(await api.put("/auth/me", { name: name.trim() })); toast("Profile saved"); }
    catch (err) { setError(err); setErrs(err.fields || {}); } finally { setBusy(false); }
  }

  async function savePw(e) {
    e.preventDefault();
    const v = {};
    if (!pw.current) v.current_password = "Enter your current password.";
    const m = validatePassword(pw.next); if (m) v.new_password = m;
    if (pw.confirm !== pw.next) v.confirm = "Passwords don't match.";
    setErrs2(v); setError2(null);
    if (Object.keys(v).length) return;
    setBusy2(true);
    try { await api.put("/auth/me", { current_password: pw.current, new_password: pw.next }); setPw({ current: "", next: "", confirm: "" }); toast("Password changed"); }
    catch (err) { setError2(err); setErrs2(err.fields || {}); } finally { setBusy2(false); }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" sub={`${user.email} · ${user.role} · joined ${fmtDate(user.created_at)}`} />
      <form onSubmit={saveName} noValidate className="mb-6 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-lg font-semibold text-navy">Your details</h2>
        <ErrorBanner error={error} />
        <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
        <TextField label="Email" value={user.email} disabled hint="Email can't be changed." readOnly />
        <Button type="submit" loading={busy}>Save changes</Button>
      </form>
      <form onSubmit={savePw} noValidate className="space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-lg font-semibold text-navy">Change password</h2>
        <ErrorBanner error={error2} />
        <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} error={errs2.current_password} />
        <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={errs2.new_password} hint="At least 8 characters, with a letter and a number." />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} error={errs2.confirm} />
        <Button type="submit" loading={busy2}>Update password</Button>
      </form>
    </div>
  );
}
