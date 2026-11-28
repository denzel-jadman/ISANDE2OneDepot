import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import SearchableSelect from "../components/SearchableSelect.jsx";
import { RecordedRepairParts } from "../components/RepairParts.jsx";
import { CustomerBill } from "../components/RepairBilling.jsx";
import { inventoryApi } from "../inventoryApi.js";

const labels = { RECEIVED: "Waiting to start", IN_REPAIR: "Work in progress", READY_FOR_PICKUP: "Work complete", PICKED_UP: "Picked up" };
const control = "mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-panel px-3";

export default function ServiceHistory() {
  const [params, setParams] = useSearchParams();
  const customer = params.get("customer") ?? "";
  const [tickets, setTickets] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setTickets(null);
    Promise.all([inventoryApi.get("/repairs", { signal: controller.signal }), inventoryApi.get("/repair-accounts", { signal: controller.signal })])
      .then(([repairs, people]) => {
        if (controller.signal.aborted) return;
        setTickets(repairs.data);
        const customers = new Map(people.data.filter((a) => a.role === "CUSTOMER").map((a) => [a.id, a]));
        repairs.data.forEach((t) => { if (t.customer) customers.set(t.customer.id, t.customer); });
        setAccounts([...customers.values()].sort((a, b) => a.name.localeCompare(b.name)));
      }).catch(() => { if (!controller.signal.aborted) setError("Could not load service history. Choose Refresh history to try again."); });
    return () => controller.abort();
  }, [refresh]);
  const search = query.trim().toLowerCase();
  const customerOptions = [
    { value: "walkin", label: "Walk-in records without an account" },
    ...accounts.map((account) => ({ value: String(account.id), label: account.name, description: account.email })),
  ];
  const shown = (tickets ?? []).filter((t) => customer && (customer === "walkin" ? !t.customerId : String(t.customerId) === customer)
    && `${t.customerName} ${t.item} ${t.issue} ${t.diagnosis ?? ""} ${t.workDone ?? ""} SVC-${String(t.id).padStart(4, "0")}`.toLowerCase().includes(search));
  return <>
    <InventoryNavbar />
    <main className="mx-auto max-w-3xl space-y-4 px-5 py-7">
      <h1 className="font-heading text-3xl">Service history</h1>
      <p className="text-gray-300">Review past and current jobs, work performed, parts, and approved bills. Account-linked history uses the customer’s account, not just their name.</p>
      <SearchableSelect id="history-customer" label="Customer history" options={customerOptions} value={customer}
        onChange={(value) => { setParams(value ? { customer: value } : {}, { replace: true }); setQuery(""); }}
        placeholder="Select or type a customer name / email" describedBy="history-customer-help"
        emptyMessage="No matching customers. Clear the search to browse all customers or choose Walk-in records." />
      <p id="history-customer-help" className="text-sm text-gray-300">Choose from the dropdown or type a name or email in the same field. Check the email when customers have the same name. For customers without an account, choose Walk-in records.</p>
      {customer === "walkin" && <p className="text-amber">Walk-in records are separate tickets. Matching names may belong to different people; confirm the ticket details with the customer.</p>}
      <label className="block font-semibold">Search selected history
        <input className={control} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Item, issue, work performed, name, or ticket number" />
      </label>
      <button type="button" className="min-h-11 rounded-card border border-gray-700 px-4" onClick={() => setRefresh((n) => n + 1)}>Refresh history</button>
      <Link to="/repair-tickets" className="ml-3 inline-flex min-h-11 items-center text-amber underline">Open repair queue</Link>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
      {!tickets && !error && <p role="status">Loading service history…</p>}
      {tickets && customer && <p role="status">{shown.length} matching {shown.length === 1 ? "ticket" : "tickets"} · newest first</p>}
      {shown.map((t) => <article key={t.id} className="space-y-3 rounded-card border border-gray-700 bg-panel p-4">
        <p className="text-sm text-gray-300">SVC-{String(t.id).padStart(4, "0")} · {t.customerName}</p>
        <h2 className="font-heading text-xl">{t.item}</h2><p className="font-semibold text-amber">{labels[t.status]}</p>
        <p>Last updated {new Date(t.updatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
        <p>Reported issue: {t.issue}</p><p>Gunsmith: {t.gunsmith?.name ?? "Not assigned"}</p>
        <p className="whitespace-pre-wrap">Diagnosis: {t.diagnosis || "Not recorded"}</p><p className="whitespace-pre-wrap">Work performed: {t.workDone || "Not recorded"}</p>
        <RecordedRepairParts sales={t.partSales} /><CustomerBill ticket={t} />
      </article>)}
    </main>
  </>;
}
