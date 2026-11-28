import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import AccountPicker from "../components/AccountPicker.jsx";
import { inventoryApi } from "../inventoryApi.js";

const control = "mt-1 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3";
const button = "min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";

export function ForgotPassword() {
  return <main className="mx-auto max-w-lg space-y-4 px-5 py-10">
    <h1 className="font-heading text-3xl">Forgot your password?</h1>
    <p>Ask the store owner for help. Give them the email address on your account so they can check your identity and create a private password reset link.</p>
    <p>The link works once and expires after 15 minutes. You choose your new password yourself.</p>
    <p className="text-sm text-gray-300">Email delivery is not enabled for this presentation. Customers, staff, and gunsmiths use owner-assisted recovery. For the owner’s account, contact the project administrator.</p>
    <Link to="/login" className="inline-flex min-h-11 items-center text-amber underline">Back to sign in</Link>
  </main>;
}

export function ResetPassword() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) { setError("Enter the same new password in both fields."); return; }
    setBusy(true); setError("");
    try {
      await inventoryApi.post("/password-reset", { token, password, confirmPassword: confirmation });
      setDone(true); setPassword(""); setConfirmation("");
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch (err) { setError(err.response?.data?.error ?? "Could not confirm the password change. Try again, or ask the owner for a new link."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-lg space-y-4 px-5 py-10">
    <h1 className="font-heading text-3xl">Choose a new password</h1>
    {done ? <>
      <p role="status">Password changed. Previous sign-ins have been closed. Sign in using your new password.</p>
      <a href="/login" className={`inline-flex items-center ${button}`}>Sign in</a>
    </> : !/^[0-9a-f]{64}$/.test(token) ? <>
      <p role="alert">This reset link is invalid or incomplete. Ask the owner for a new link.</p>
      <Link to="/forgot-password" className="text-amber underline">Get password help</Link>
    </> : <form onSubmit={submit} className="space-y-4 rounded-card border border-gray-700 bg-panel p-5">
      <p>Use 12 to 128 characters. The link expires after 15 minutes and can be used once.</p>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block font-semibold">New password<input type={show ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={control} /></label>
        <label className="block font-semibold">Confirm new password<input type={show ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={control} /></label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />Show passwords</label>
        <button className={button}>{busy ? "Changing password…" : "Save new password"}</button>
      </fieldset>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    </form>}
  </main>;
}

export default function AccountRecovery() {
  const [accounts, setAccounts] = useState(null);
  const [accountId, setAccountId] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.get("/account-recovery", { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) { setAccounts(data); setError(""); } })
      .catch(() => { if (!controller.signal.aborted) setError("Could not load accounts. Choose Refresh accounts to try again."); });
    return () => controller.abort();
  }, [refresh]);
  const account = accounts?.find((entry) => String(entry.id) === accountId);
  const link = result ? new URL(`/reset-password#${result.token}`, window.location.origin).href : "";
  async function generate(event) {
    event.preventDefault();
    if (busy || !checked || !account) return;
    setBusy(true); setError(""); setResult(null); setCopied(false);
    try { const { data } = await inventoryApi.post("/account-recovery", { accountId: account.id, identityChecked: true }); setResult(data); }
    catch (err) { setError(err.response?.data?.error ?? "Could not create a reset link. Try again."); }
    finally { setBusy(false); }
  }
  return <><InventoryNavbar /><main className="mx-auto max-w-2xl space-y-4 px-5 py-7">
    <h1 className="font-heading text-3xl">Account recovery</h1>
    <p>Check the account holder’s identity, then give them a private link to choose a new password. Creating another link replaces their previous unused link.</p>
    <form onSubmit={generate} className="space-y-4 rounded-card border border-gray-700 bg-panel p-5">
      <AccountPicker id="recovery-account" label="Account" accounts={(accounts ?? []).filter((entry) => entry.active)} value={accountId} required disabled={busy || !accounts}
        onChange={(value) => { setAccountId(value); setChecked(false); setResult(null); setCopied(false); }} />
      {account && <p>{account.email} · {account.role === "STAFF" ? "Staff" : account.role === "GUNSMITH" ? "Gunsmith" : "Customer"}</p>}
      <label className="flex gap-3"><input type="checkbox" checked={checked} disabled={busy || !account} onChange={(event) => setChecked(event.target.checked)} className="mt-1 h-5 w-5" /><span>I have checked this person’s identity and confirmed the correct account.</span></label>
      <button disabled={busy || !account || !checked} className={button}>{busy ? "Creating link…" : "Create one-time reset link"}</button>
    </form>
    {result && <section className="space-y-3 rounded-card border border-amber bg-panel p-5">
      <h2 className="font-heading text-xl">Reset link for {result.account.name}</h2>
      <p>Expires at {new Date(result.expiresAt).toLocaleTimeString("en-PH")}. Share only with this account holder.</p>
      <label className="block font-semibold">Private reset link<input readOnly value={link} className={control} onFocus={(event) => event.target.select()} /></label>
      <button type="button" className={button} onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); } }}>Copy reset link</button>
      <p role="status">{copied ? "Reset link copied." : "You can also select the link above and copy it manually."}</p>
    </section>}
    {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    <button type="button" className="min-h-11 text-amber underline" disabled={busy} onClick={() => setRefresh((n) => n + 1)}>Refresh accounts</button>
    <p className="text-sm text-gray-300">Disabled accounts cannot reset passwords. Enable staff access first if appropriate. The owner account is managed separately by the project administrator.</p>
  </main></>;
}
