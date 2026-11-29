import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import Navbar from "../components/Navbar.jsx";
import AccountPicker from "../components/AccountPicker.jsx";
import RepairParts, { RecordedRepairParts } from "../components/RepairParts.jsx";
import { inventoryApi } from "../inventoryApi.js";
import RepairBilling, { CustomerBill, paymentState } from "../components/RepairBilling.jsx";
import { useOwnerSession } from "../ownerSession.jsx";

const labels = {
  RECEIVED: "Received by the shop",
  IN_REPAIR: "Repair in progress",
  READY_FOR_PICKUP: "Ready for pickup",
  PICKED_UP: "Picked up",
};
const actions = {
  RECEIVED: "Start repair",
  IN_REPAIR: "Mark ready for pickup",
  READY_FOR_PICKUP: "Mark picked up",
};
const blank = { jobType: "REPAIR", customerName: "", item: "", issue: "", customerId: "", gunsmithId: "" };
const button = "inline-flex min-h-11 items-center rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";
const input = "mt-1 w-full rounded-card border border-gray-700 bg-gunmetal p-3";
const panel = "space-y-3 rounded-card border border-gray-700 bg-panel p-5";
const ticketNumber = (id) => `SVC-${String(id).padStart(4, "0")}`;

export function CustomerRepairTracking({ trackingKey }) {
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(Boolean(trackingKey));

  useEffect(() => {
    if (!trackingKey) return;
    const controller = new AbortController();
    inventoryApi.get("/repairs/status", { headers: { "X-Repair-Key": trackingKey }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setTicket(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.response?.data?.error ?? "Could not load the repair. Try refreshing.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [trackingKey, refresh]);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-xl space-y-4 px-5 py-7">
        <h1 className="font-heading text-3xl">Repairs</h1>
        {!trackingKey && <p className={panel}>
          Bring your item to the shop for repair. When the shop creates your ticket, ask for a private tracking link to check its status here.
        </p>}
        {!trackingKey && <Link to="/login" className={button}>Sign in or create an account</Link>}
        {ticket && <section className={panel}>
          <p className="text-sm text-gray-300">{ticketNumber(ticket.id)}</p>
          <h2 className="break-words font-heading text-xl">{ticket.item}</h2>
          <p role="status" className="font-semibold text-amber">{labels[ticket.status]}</p>
          <CustomerBill ticket={ticket} />
          <p className="text-sm text-gray-300">Updated {new Date(ticket.updatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
        </section>}
        {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
        {loading && <p role="status">Checking repair status…</p>}
        {trackingKey && <button type="button" className={button} disabled={loading} onClick={() => {
          setError("");
          setLoading(true);
          setRefresh((value) => value + 1);
        }}>Refresh status</button>}
      </main>
    </>
  );
}

function CreateRepairAccount({ onCreated, open, setOpen, staff = false }) {
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    saving.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const { data } = await inventoryApi.post("/repair-accounts", Object.fromEntries(new FormData(form)));
      onCreated(data);
      form.reset();
      setStatus(`Account created for ${data.name}.`);
    } catch (err) {
      setError(err.response?.data?.error ?? "Could not create the account. Refresh tickets and check the account list.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <details className={panel} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">{staff ? "Create a customer account" : "Create a customer or gunsmith account"}</summary>
    <form className="space-y-3" onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block font-semibold">Account type
          <select name="role" className={input}><option value="CUSTOMER">Customer</option>{!staff && <option value="GUNSMITH">Gunsmith</option>}</select>
        </label>
        <label className="block font-semibold">Account name
          <input id="repair-account-name" name="name" required maxLength={160} className={input} />
        </label>
        <label className="block font-semibold">Email address
          <input name="email" type="email" required maxLength={254} autoComplete="off" className={input} />
        </label>
        <label className="block font-semibold">Password (at least 12 characters)
          <input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" className={input} />
        </label>
        <p className="text-sm text-gray-300">Let the account holder enter their own password if they are present.</p>
        <button className={button}>Create account</button>
      </fieldset>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
      {status && <p role="status">{status}</p>}
    </form>
  </details>;
}

function RepairCard({ ticket, gunsmiths, busy, advance, assign, save, staff = false }) {
  const link = new URL(`/repairs#${ticket.trackingKey}`, window.location.origin).href;
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const linkInput = useRef(null);
  const [gunsmith, setGunsmith] = useState(String(ticket.gunsmithId ?? ""));

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
    }
  }

  const payment = paymentState(ticket);
  const buildBlocked = ticket.jobType === "BUILD" && ticket.status === "RECEIVED" && (payment.deposit == null || payment.paid < payment.deposit);
  const tone = ticket.status === "PICKED_UP" ? "bg-olive/20 text-[#BBD8A3]" : ["IN_REPAIR", "READY_FOR_PICKUP"].includes(ticket.status) ? "bg-amber/15 text-amber" : "bg-gray-700 text-gray-100";
  const nextStep = ticket.status === "PICKED_UP" ? "Unit released. This ticket is complete."
    : ticket.status === "READY_FOR_PICKUP" ? payment.approved == null ? staff ? "Waiting for the owner to approve the final bill." : "Review and approve the final bill before collecting the balance."
      : payment.fullyPaid ? "Fully paid. The unit can be handed over to the customer." : "Record the remaining payment before handing over the unit."
    : buildBlocked ? "Build quotation and 50% downpayment are required before work starts."
    : !ticket.gunsmithId ? "Waiting for the owner to assign a gunsmith." : ticket.status === "RECEIVED" ? "Assigned and waiting for work to start." : "The gunsmith is working on this unit.";
  const money = (cents) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(cents / 100);
  return <article className="overflow-hidden rounded-card border border-gray-700 bg-panel">
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono-data text-sm text-gray-300">{ticketNumber(ticket.id)} · {ticket.jobType === "BUILD" ? "Build" : ticket.jobType === "UPGRADE" ? "Upgrade" : "Repair"}</p>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${tone}`}>{ticket.status === "READY_FOR_PICKUP" && !payment.fullyPaid ? "Work complete" : labels[ticket.status]}</span>
      </div>
      <h2 className="break-words font-heading text-2xl">{ticket.item}</h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div><dt className="text-sm text-gray-400">Customer</dt><dd className="break-words font-semibold">{ticket.customerName}</dd></div>
        <div><dt className="text-sm text-gray-400">Assigned gunsmith</dt><dd className="font-semibold">{ticket.gunsmith?.name ?? "Not assigned yet"}</dd></div>
      </dl>
      <p className="rounded-card bg-gunmetal p-3 text-gray-200">{nextStep}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" aria-expanded={expanded} aria-controls={`repair-details-${ticket.id}`} onClick={() => setExpanded(!expanded)} className="min-h-11 rounded-card border border-gray-600 px-4 font-semibold text-amber">
          {expanded ? "Close ticket details" : "Open ticket details"}
        </button>
        {(!staff || ticket.status === "READY_FOR_PICKUP") && actions[ticket.status] && <button type="button" className={button}
          disabled={busy || buildBlocked || (ticket.status === "READY_FOR_PICKUP" && !payment.fullyPaid)} onClick={() => advance(ticket)}>{actions[ticket.status]}</button>}
        {payment.approved != null && <p className={`text-sm font-semibold ${payment.fullyPaid ? "text-[#BBD8A3]" : "text-amber"}`}>{payment.fullyPaid ? "Fully paid" : `Balance ${money(payment.approved - payment.paid)}`}</p>}
      </div>
    </div>
    <div id={`repair-details-${ticket.id}`} hidden={!expanded} className="space-y-4 border-t border-gray-700 p-4 sm:p-5">
    {!staff && !!gunsmiths.length && ["RECEIVED", "IN_REPAIR"].includes(ticket.status) && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
      event.preventDefault();
      assign(ticket, Number(gunsmith));
    }}>
      <div className="min-w-0 flex-1">
        <AccountPicker id={`repair-gunsmith-${ticket.id}`} label="Gunsmith for this ticket" accounts={gunsmiths}
          emptyOption="Select gunsmith" value={gunsmith} onChange={setGunsmith} disabled={busy} />
      </div>
      <button className={button} disabled={busy || !gunsmith || Number(gunsmith) === ticket.gunsmithId}>Assign gunsmith</button>
    </form>}
    <section className="space-y-2"><h3 className="font-heading text-xl">Reported issue & work</h3>
    <p className="whitespace-pre-wrap break-words">{ticket.issue}</p>
    {ticket.customer && <p className="break-words">Linked account: {ticket.customer.email} · <Link className="inline-flex min-h-11 items-center text-amber underline" to={`/service-history?customer=${ticket.customerId}`}>View service history</Link></p>}
    {ticket.gunsmith && <p>Assigned gunsmith: {ticket.gunsmith.name}</p>}
    {ticket.diagnosis && <p className="whitespace-pre-wrap break-words">Diagnosis: {ticket.diagnosis}</p>}
    {ticket.workDone && <p className="whitespace-pre-wrap break-words">Work performed: {ticket.workDone}</p>}
    </section>
    <RecordedRepairParts sales={ticket.partSales} />
    <RepairBilling key={ticket.billingVersion} ticket={ticket} staff={staff} busy={busy} save={save} />
    {!ticket.customerId && <label className="block text-sm font-semibold">
      Private customer link
      <input readOnly ref={linkInput} value={link} className={input} onFocus={(event) => event.target.select()} />
    </label>}
    <div className="flex flex-wrap gap-3">
      {!ticket.customerId && <button type="button" className="min-h-11 rounded-card border border-gray-700 px-4" onClick={copy}>
        Copy tracking link
      </button>}
      {!ticket.customerId && <Link to={`/repairs#${ticket.trackingKey}`} className="inline-flex min-h-11 items-center text-amber underline">Open customer view</Link>}
    </div>
    {copied && <p role="status">Private link copied.</p>}
    </div>
  </article>;
}

export function OwnerRepairTickets() {
  const { inventoryAccount } = useOwnerSession();
  const staff = inventoryAccount?.role === "STAFF";
  const [tickets, setTickets] = useState(null);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showIntake, setShowIntake] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const pending = useRef(null);
  const saving = useRef(false);
  const [queueFilter, setQueueFilter] = useState("active");
  const [queueSearch, setQueueSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      inventoryApi.get("/repairs", { signal: controller.signal }),
      inventoryApi.get("/repair-accounts", { signal: controller.signal }),
    ]).then(([ticketResponse, accountResponse]) => {
        if (!controller.signal.aborted) {
          setTickets(ticketResponse.data);
          setAccounts(accountResponse.data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load repair tickets. Refresh the list to try again.");
      });
    return () => controller.abort();
  }, [refresh]);

  async function save(method, path, data, message, onFailure) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await inventoryApi[method](path, data);
      const ticket = response.data;
      setTickets((previous) => method === "post" && !previous.some(({ id }) => id === ticket.id)
        ? [ticket, ...previous] : previous.map((item) => item.id === ticket.id ? ticket : item));
      setStatus(message);
      return true;
    } catch (err) {
      onFailure?.(err.response?.status, err.response?.data?.error);
      setError(err.response?.data?.error ?? "Could not confirm the update. Try the same action again.");
      return false;
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  async function create(event) {
    event.preventDefault();
    const details = Object.fromEntries(Object.entries(form).map(([name, value]) => [name, value.trim()]));
    if ((!details.customerId && !details.customerName) || !details.item || !details.issue) {
      setError("Enter the customer name, item, and reported issue.");
      return;
    }
    const contents = JSON.stringify(details);
    if (pending.current?.contents !== contents) pending.current = { contents, trackingKey: crypto.randomUUID() };
    const data = {
      ...details, trackingKey: pending.current.trackingKey,
      customerId: details.customerId ? Number(details.customerId) : null,
      gunsmithId: details.gunsmithId ? Number(details.gunsmithId) : null,
    };
    if (await save("post", "/repairs", data, details.customerId
      ? "Ticket created. The customer can see it under My repairs."
      : "Ticket created. Share the private link with the customer.")) {
      pending.current = null;
      setForm(blank);
      setShowIntake(false);
      setQueueFilter("active");
      setQueueSearch("");
    }
  }

  const customers = accounts.filter(({ role }) => role === "CUSTOMER");
  const gunsmiths = accounts.filter(({ role }) => role === "GUNSMITH");
  const search = queueSearch.trim().toLowerCase();
  const queued = tickets?.filter((ticket) => {
    const matches = queueFilter === "all" || (queueFilter === "active" ? ticket.status !== "PICKED_UP"
      : queueFilter === "unassigned" ? ticket.status === "RECEIVED" && !ticket.gunsmithId : ticket.status === queueFilter);
    return matches && `${ticket.customerName} ${ticket.item} ${ticket.customer?.email ?? ""} SVC-${String(ticket.id).padStart(4, "0")}`.toLowerCase().includes(search);
  }).sort((a, b) => queueFilter === "PICKED_UP" || queueFilter === "all" ? b.id - a.id : a.id - b.id);

  return (
    <>
      <InventoryNavbar />
      <main className="mx-auto max-w-5xl space-y-5 px-5 py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h1 className="font-heading text-3xl">Repair tickets</h1><p className="mt-2 text-gray-300">Track drop-offs, work progress, payments, and pickup.</p></div>
          <button type="button" className={button} disabled={busy} aria-expanded={showIntake} aria-controls="repair-intake" onClick={() => setShowIntake(!showIntake)}>{showIntake ? "Close new ticket" : "+ New repair ticket"}</button>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link to="/service-history" className="inline-flex min-h-11 items-center text-amber underline">View customer service history</Link>
          {!staff && <Link to="/gunsmith-payouts" className="inline-flex min-h-11 items-center text-amber underline">Gunsmith payouts</Link>}
        </div>
        <div id="repair-intake" hidden={!showIntake} className="space-y-4">
        {tickets && <CreateRepairAccount staff={staff} open={showAccountForm} setOpen={setShowAccountForm} onCreated={(account) => {
          setAccounts((current) => [...current, account]);
          setForm((current) => account.role === "CUSTOMER"
            ? { ...current, customerId: String(account.id) }
            : { ...current, gunsmithId: String(account.id) });
        }} />}
        <form className={panel} onSubmit={create}>
          <h2 className="font-heading text-xl">New repair ticket</h2>
          <fieldset disabled={busy || !tickets} className="space-y-3">
            <label className="block font-semibold">Service type<select className={input} value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })}><option value="REPAIR">Repair</option><option value="UPGRADE">Upgrade</option><option value="BUILD">Build a unit</option></select></label>
            <AccountPicker id="repair-customer-account" label="Customer account" accounts={customers}
              emptyOption="Walk-in without an account" value={form.customerId} disabled={busy}
              onChange={(customerId) => setForm((current) => ({ ...current, customerId, customerName: "" }))}
              describedBy="repair-customer-help" />
            <p id="repair-customer-help" className="text-sm text-gray-300">Type a name or email and choose the matching account. For customers without an account, choose Walk-in without an account.</p>
            {!form.customerId && <button type="button" className="min-h-11 text-amber underline"
              onClick={() => {
                setShowAccountForm(true);
                requestAnimationFrame(() => document.getElementById("repair-account-name")?.focus());
              }}>Create an account for this customer</button>}
            {!form.customerId && <label className="block font-semibold">Customer name
              <input required maxLength={160} className={input} value={form.customerName}
                onChange={(event) => setForm({ ...form, customerName: event.target.value })} />
            </label>}
            {!staff && <AccountPicker id="repair-intake-gunsmith" label="Assign a gunsmith (optional)" accounts={gunsmiths}
              emptyOption="Assign later" value={form.gunsmithId} disabled={busy}
              onChange={(gunsmithId) => setForm((current) => ({ ...current, gunsmithId }))} />}
            {staff && <p className="text-sm text-gray-300">The owner will assign a gunsmith after intake.</p>}
            <label className="block font-semibold">Item
              <input required maxLength={160} className={input} value={form.item}
                onChange={(event) => setForm({ ...form, item: event.target.value })} />
            </label>
            <label className="block font-semibold">Reported issue
              <textarea required maxLength={1000} rows={3} className={input} value={form.issue}
                onChange={(event) => setForm({ ...form, issue: event.target.value })} />
            </label>
            <button className={button}>{busy ? "Saving…" : "Create ticket"}</button>
          </fieldset>
        </form>
        </div>
        {error && <p role="alert" className="rounded-card border border-warning/60 bg-panel p-4 text-[#F6A59F]">{error}</p>}
        {status && <p role="status">{status}</p>}
        {!tickets && !error && <p role="status">Loading repair tickets…</p>}
        <button type="button" disabled={busy || (!tickets && !error)} className="min-h-11 rounded-card border border-gray-700 px-4" onClick={() => {
          setError("");
          setTickets(null);
          setRefresh((value) => value + 1);
        }}>Refresh tickets</button>
        {tickets && <div role="group" aria-label="Repair status filters" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { value: "active", label: "Active jobs", count: tickets.filter((t) => t.status !== "PICKED_UP").length },
            { value: "RECEIVED", label: "Waiting to start", count: tickets.filter((t) => t.status === "RECEIVED").length },
            { value: "IN_REPAIR", label: "Work in progress", count: tickets.filter((t) => t.status === "IN_REPAIR").length },
            { value: "READY_FOR_PICKUP", label: "Awaiting pickup", count: tickets.filter((t) => t.status === "READY_FOR_PICKUP").length },
          ].map((group) => <button key={group.value} type="button" aria-pressed={queueFilter === group.value} onClick={() => setQueueFilter(group.value)} className={`rounded-card border bg-panel p-4 text-left ${queueFilter === group.value ? "border-amber ring-1 ring-amber" : "border-gray-700"}`}>
            <span className="block font-heading text-3xl text-amber">{group.count}</span><span className="block mt-1 font-semibold">{group.label}</span>
          </button>)}
        </div>}
        <section className="space-y-3 rounded-card border border-gray-700 bg-panel p-4" aria-label="Repair queue">
          <h2 className="font-heading text-2xl">Repair queue</h2>
          <p className="text-sm text-gray-300">Active jobs are shown oldest ticket first. Builds still require their downpayment before work starts.</p>
          <div className="grid gap-3 md:grid-cols-2">
          <label className="block font-semibold">Show jobs<select aria-label="Show jobs" className={input} value={queueFilter} onChange={(e) => setQueueFilter(e.target.value)}>
            <option value="active">Active jobs</option><option value="unassigned">Waiting for gunsmith assignment</option><option value="RECEIVED">Waiting to start</option><option value="IN_REPAIR">Work in progress</option><option value="READY_FOR_PICKUP">Work complete / awaiting pickup</option><option value="PICKED_UP">Picked up</option><option value="all">All jobs</option>
          </select></label>
          <label className="block font-semibold">Search repair queue<input className={input} value={queueSearch} onChange={(e) => setQueueSearch(e.target.value)} placeholder="Customer, email, item, or ticket number" /></label>
          </div>
          {tickets && <p role="status">{queued.length} matching {queued.length === 1 ? "job" : "jobs"}</p>}
        </section>
        {tickets?.length === 0 && <p>No repair tickets yet.</p>}
        {tickets?.length > 0 && !queued.length && <p>No jobs match this view.</p>}
        {queued?.map((ticket) => <RepairCard save={save} staff={staff} key={ticket.id} ticket={ticket} gunsmiths={gunsmiths} busy={busy}
          assign={(current, gunsmithId) => save("patch", `/repairs/${current.id}/gunsmith`, { gunsmithId }, "Gunsmith assigned.")}
          advance={(current) => save("patch", `/repairs/${current.id}/advance`, { status: current.status }, "Repair status updated.")} />)}
      </main>
    </>
  );
}

function AssignedRepairCard({ ticket, busy, save, recordParts, onPartBusyChange }) {
  const [diagnosis, setDiagnosis] = useState(ticket.diagnosis ?? "");
  const [workDone, setWorkDone] = useState(ticket.workDone ?? "");
  const editable = ticket.status === "RECEIVED" || ticket.status === "IN_REPAIR";
  return <article className={panel}>
    <p className="text-sm text-gray-300">{ticketNumber(ticket.id)}</p>
    <h2 className="break-words font-heading text-xl">{ticket.item}</h2>
    <p className="font-semibold text-amber">{labels[ticket.status]}</p>
    <p className="whitespace-pre-wrap break-words">{ticket.issue}</p>
    {editable ? <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      save(ticket, { status: ticket.status, diagnosis, workDone });
    }}>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block font-semibold">Diagnosis
          <textarea rows={2} maxLength={1000} className={input} value={diagnosis}
            onChange={(event) => setDiagnosis(event.target.value)} />
        </label>
        <label className="block font-semibold">Work performed
          <textarea rows={2} maxLength={1000} className={input} value={workDone}
            onChange={(event) => setWorkDone(event.target.value)} />
        </label>
        <button className={button}>{actions[ticket.status]}</button>
      </fieldset>
    </form> : <>
      {ticket.diagnosis && <p className="whitespace-pre-wrap break-words">Diagnosis: {ticket.diagnosis}</p>}
      {ticket.workDone && <p className="whitespace-pre-wrap break-words">Work performed: {ticket.workDone}</p>}
    </>}
    <RecordedRepairParts sales={ticket.partSales} />
    <RepairParts ticket={ticket} disabled={busy} onRecorded={(sale) => recordParts(ticket.id, sale)} onBusyChange={onPartBusyChange} />
  </article>;
}

export function AccountRepairs({ gunsmith = false }) {
  const title = gunsmith ? "Assigned repairs" : "My repairs";
  const endpoint = gunsmith ? "/assigned-repairs" : "/my-repairs";
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [recordingPart, setRecordingPart] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.get(endpoint, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setTickets(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.response?.data?.error ?? "Could not load repairs.");
      });
    return () => controller.abort();
  }, [endpoint, refresh]);

  async function save(ticket, details) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const { data } = await inventoryApi.patch(`${endpoint}/${ticket.id}/advance`, details);
      setTickets((previous) => previous.map((entry) => entry.id === data.id ? data : entry));
    } catch (err) {
      setError(err.response?.data?.error ?? "Could not confirm the update. Try again.");
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  return <>
    <Navbar />
    <main className="mx-auto max-w-3xl space-y-4 px-5 py-7">
      <h1 className="font-heading text-3xl">{title}</h1>
      {!gunsmith && <p className="text-gray-300">At repair drop-off, give the shop the email address you used to create your account so they can link your ticket.</p>}
      <button type="button" className={button} disabled={busy || recordingPart || (!tickets && !error)} onClick={() => {
        setTickets(null);
        setError("");
        setRefresh((value) => value + 1);
      }}>Refresh repairs</button>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
      {!tickets && !error && <p role="status">Loading repairs…</p>}
      {tickets?.length === 0 && <p>{gunsmith ? "No repairs assigned to you." : "No repairs linked to your account yet."}</p>}
      {tickets?.map((ticket) => gunsmith
        ? <AssignedRepairCard key={ticket.id} ticket={ticket} busy={busy || recordingPart} save={save}
          onPartBusyChange={setRecordingPart}
          recordParts={(id, sale) => setTickets((current) => current.map((entry) =>
            entry.id === id && !entry.partSales.some((existing) => existing.id === sale.id)
              ? { ...entry, partSales: [sale, ...entry.partSales] } : entry))} />
        : <article key={ticket.id} className={panel}>
          <p className="text-sm text-gray-300">{ticketNumber(ticket.id)}</p>
          <h2 className="break-words font-heading text-xl">{ticket.item}</h2>
          <p className="font-semibold text-amber">{labels[ticket.status]}</p>
          <CustomerBill ticket={ticket} />
          <p className="text-sm text-gray-300">Updated {new Date(ticket.updatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
        </article>)}
    </main>
  </>;
}
