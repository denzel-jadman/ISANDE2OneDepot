import { useEffect, useRef, useState } from "react";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import AccountPicker from "../components/AccountPicker.jsx";
import { inventoryApi } from "../inventoryApi.js";
const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const key = "onedepot_pending_gunsmith_payout";
const button = "min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";
const control = "mt-1 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3";
export default function GunsmithPayouts() {
  const [data, setData] = useState(null), [gunsmithId, setGunsmithId] = useState(""), [selected, setSelected] = useState([]);
  const [method, setMethod] = useState("CASH"), [reference, setReference] = useState(""), [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [pending, setPending] = useState(() => { try { return JSON.parse(sessionStorage.getItem(key) || "null"); } catch { return null; } });
  const saving = useRef(false);
  async function load(before) {
    try { const { data: response } = await inventoryApi.get("/gunsmith-payouts", { params: { before } }); setData((old) => before ? { ...response, history: [...old.history, ...response.history] } : response); setError(""); }
    catch { setError("Could not load payouts. Refresh the list before recording a payout."); }
  }
  useEffect(() => { load(); }, []);
  const accounts = [...new Map((data?.jobs ?? []).map((job) => [job.gunsmith.id, job.gunsmith])).values()];
  const jobs = (data?.jobs ?? []).filter((job) => String(job.gunsmith.id) === gunsmithId);
  const total = pending ? pending.ticketIds.length * 700 : selected.length * 700;
  async function record(event) {
    event.preventDefault(); if (saving.current || (!pending && (!confirmed || !selected.length))) return;
    saving.current = true; setBusy(true); setError(""); setMessage("");
    const body = pending ?? { requestId: crypto.randomUUID(), gunsmithId: Number(gunsmithId), ticketIds: selected, method, reference: method === "GCASH" ? reference : "", confirmedPaid: true };
    sessionStorage.setItem(key, JSON.stringify(body)); setPending(body);
    try {
      const { data: payout } = await inventoryApi.post("/gunsmith-payouts", body);
      sessionStorage.removeItem(key); setPending(null); setSelected([]); setConfirmed(false); setReference("");
      setMessage(`Payout PAY-${String(payout.id).padStart(4, "0")} recorded: ${money.format(payout.items.length * 700)} for ${payout.gunsmith.name}.`);
      await load();
    } catch (err) {
      if ([400, 403, 409].includes(err.response?.status)) { sessionStorage.removeItem(key); setPending(null); setSelected([]); setConfirmed(false); await load(); }
      setError(err.response?.data?.error ?? "Could not confirm the payout. Retry the same payout to check without recording it twice.");
    } finally { saving.current = false; setBusy(false); }
  }
  return <><InventoryNavbar /><main className="mx-auto max-w-3xl space-y-5 px-5 py-7">
    <h1 className="font-heading text-3xl">Gunsmith payouts</h1>
    <p>Settle completed, fully customer-paid jobs at the end of the day. Each unit earns the assigned gunsmith ₱700. Unpaid jobs from earlier days remain here.</p>
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-card border border-gray-700 bg-panel p-4"><p className="text-gray-300">Jobs awaiting payout</p><p className="font-heading text-3xl">{data?.jobs.length ?? "—"}</p></div>
      <div className="rounded-card border border-gray-700 bg-panel p-4"><p className="text-gray-300">Total outstanding</p><p className="font-heading text-3xl text-amber">{data ? money.format(data.jobs.length * 700) : "—"}</p></div>
    </div>
    {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}{message && <p role="status">{message}</p>}
    <button disabled={busy} type="button" className="min-h-11 text-amber underline" onClick={() => { setSelected([]); setConfirmed(false); load(); }}>Refresh payouts</button>
    {!data && !error && <p role="status">Loading payouts…</p>}
    {data && !data.jobs.length && !pending && <p className="rounded-card border border-gray-700 bg-panel p-5">No completed, fully paid jobs awaiting gunsmith payout.</p>}
    {((data?.jobs.length ?? 0) > 0 || pending) && <form onSubmit={record} className="space-y-4 rounded-card border border-gray-700 bg-panel p-5">
      <h2 className="font-heading text-2xl">Record an end-of-day payout</h2>
      {pending && <p className="text-amber">Confirmation pending for {pending.ticketIds.length} jobs. Retry to check the same payout. Do not pay the gunsmith again.</p>}
      <fieldset disabled={busy || !!pending} className="space-y-4">
        <AccountPicker id="payout-gunsmith" label="Gunsmith" accounts={accounts} value={gunsmithId} disabled={busy || !!pending} onChange={(value) => { setGunsmithId(value); setSelected([]); setConfirmed(false); }} />
        {!!jobs.length && <>
          <button type="button" className="min-h-11 text-amber underline" onClick={() => setSelected(jobs.slice(0, 100).map((job) => job.id))}>Select all eligible jobs (up to 100)</button>
          <ul className="space-y-2">{jobs.map((job) => <li key={job.id} className="rounded-card bg-gunmetal p-3">
            <label className="flex gap-3"><input type="checkbox" checked={selected.includes(job.id)} className="mt-1 h-5 w-5 shrink-0" onChange={(event) => { setSelected((old) => event.target.checked ? [...old, job.id] : old.filter((id) => id !== job.id)); setConfirmed(false); }} />
              <span><strong>SVC-{String(job.id).padStart(4, "0")} · {job.item}</strong><span className="block text-sm text-gray-300">{job.customerName} · {job.jobType} · {money.format(job.amount)}</span></span>
            </label>
          </li>)}</ul>
        </>}
        <label className="block font-semibold">Payout method<select aria-label="Payout method" className={control} value={method} onChange={(event) => setMethod(event.target.value)}><option value="CASH">Cash</option><option value="GCASH">GCash</option></select></label>
        {method === "GCASH" && <label className="block font-semibold">GCash payout reference<input required maxLength={120} className={control} value={reference} onChange={(event) => setReference(event.target.value)} /></label>}
        <p>This records money already given to the gunsmith. It does not transfer money or deduct stock. Check the selected jobs carefully; saved payouts cannot be edited here.</p>
        <label className="flex gap-3"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5" /><span>I have paid this total to the selected gunsmith.</span></label>
      </fieldset>
      {selected.length > 100 && <p role="alert" className="text-[#F6A59F]">Choose no more than 100 jobs in one payout.</p>}
      <p className="text-xl font-semibold">Selected payout: {money.format(total)}</p>
      <button disabled={busy || (!pending && (!confirmed || !selected.length || selected.length > 100 || !!error))} className={button}>{busy ? "Saving…" : pending ? "Retry payout confirmation" : "Record gunsmith payout"}</button>
    </form>}
    <section className="space-y-3"><h2 className="font-heading text-2xl">Payout history</h2>
      {data?.history.length === 0 && <p>No payouts recorded yet.</p>}
      {data?.history.map((payout) => <article key={payout.id} className="space-y-2 rounded-card border border-gray-700 bg-panel p-4">
        <h3 className="font-semibold">PAY-{String(payout.id).padStart(4, "0")} · {payout.gunsmith.name}</h3>
        <p className="text-xl text-amber">{money.format(payout.items.reduce((sum, item) => sum + Number(item.amount), 0))} · {payout.method === "GCASH" ? "GCash" : "Cash"}</p>
        <p className="text-sm text-gray-300">{new Date(payout.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })} · {payout.reference || "No transfer reference"} · Recorded by {payout.recordedBy}</p>
        <details><summary className="cursor-pointer py-2 text-amber">View {payout.items.length} paid jobs</summary>{payout.items.map((item) => <p key={item.id} className="py-1">SVC-{String(item.ticketId).padStart(4, "0")} · {item.item} · {money.format(item.amount)}</p>)}</details>
      </article>)}
      {data?.next && <button type="button" className="min-h-11 text-amber underline" disabled={busy} onClick={() => load(data.next)}>Show older payouts</button>}
    </section>
  </main></>;
}
