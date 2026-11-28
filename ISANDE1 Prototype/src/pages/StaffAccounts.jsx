import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import { inventoryApi } from "../inventoryApi.js";

const control = "mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-gunmetal px-3";
const button = "min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";

export default function StaffAccounts() {
  const [accounts, setAccounts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.get("/staff-accounts", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setAccounts(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load staff accounts. Choose Refresh accounts to try again.");
    });
    return () => controller.abort();
  }, [refresh]);

  async function save(action) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (err) { setError(err.response?.data?.error ?? "Could not confirm the change. Refresh accounts and check before trying again."); }
    finally { saving.current = false; setBusy(false); }
  }

  function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.confirmPassword) {
      setError("Enter the same password in both password fields.");
      form.elements.namedItem("confirmPassword").focus();
      return;
    }
    save(async () => {
      const { data: account } = await inventoryApi.post("/staff-accounts", { name: data.name, email: data.email, password: data.password });
      setAccounts((current) => [...(current ?? []), { ...account, active: true }]);
      form.reset();
      setMessage(`Staff account created for ${account.name}. They can sign in using their email and password.`);
    });
  }

  function toggle(account) {
    save(async () => {
      await inventoryApi.patch(`/staff-accounts/${account.id}/access`, { active: !account.active });
      setAccounts((current) => current.map((entry) => entry.id === account.id ? { ...entry, active: !account.active } : entry));
      setMessage(`${account.name} can ${account.active ? "no longer sign in or use an open session" : "sign in again"}.`);
    });
  }

  return <>
    <InventoryNavbar />
    <main className="mx-auto max-w-3xl space-y-5 px-5 py-7">
      <h1 className="font-heading text-3xl">Staff accounts</h1>
      <p className="text-gray-300">Give the Head of Sales their own sign-in. Staff can check stock, record walk-in sales, and log repair drop-offs.</p>
      <form onSubmit={create} className="rounded-card border border-gray-700 bg-panel p-5">
        <h2 className="mb-3 font-heading text-xl">Create a staff account</h2>
        <fieldset disabled={busy || !accounts} className="space-y-3">
          <label className="block font-semibold">Staff name<input name="name" required maxLength={160} autoComplete="name" className={control} /></label>
          <label className="block font-semibold">Email address<input name="email" type="email" required maxLength={254} autoComplete="off" className={control} /></label>
          <label className="block font-semibold">Password<input name="password" type={showPassword ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" className={control} /></label>
          <p className="text-sm text-gray-300">Use 12 to 128 characters. Let the staff member enter their password if they are present.</p>
          <label className="block font-semibold">Confirm password<input name="confirmPassword" type={showPassword ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" className={control} /></label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />Show passwords</label>
          <button className={button}>{busy ? "Saving…" : "Create staff account"}</button>
        </fieldset>
      </form>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
      {message && <p role="status">{message}</p>}
      <Link to="/account-recovery" className="inline-flex min-h-11 items-center text-amber underline">Help someone reset a forgotten password</Link>
      <h2 className="font-heading text-xl">Current staff</h2>
      {!accounts && !error && <p role="status">Loading staff accounts…</p>}
      {accounts?.length === 0 && <p>No staff accounts yet.</p>}
      {accounts?.map((account) => <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-gray-700 bg-panel p-4">
        <div><h3 className="font-semibold">{account.name}</h3><p>{account.email}</p><p className="text-sm text-gray-300">{account.active ? "Access enabled" : "Access disabled"}</p></div>
        <button disabled={busy} type="button" className="min-h-11 rounded-card border border-gray-700 px-4 disabled:opacity-50" onClick={() => toggle(account)}>{account.active ? "Disable access" : "Enable access"}</button>
      </article>)}
      <button type="button" disabled={busy} className="min-h-11 text-amber underline" onClick={() => { setError(""); setRefresh((n) => n + 1); }}>Refresh accounts</button>
    </main>
  </>;
}
