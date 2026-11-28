import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../inventoryApi.js";

export default function StockAlerts({ compact = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    let controller;
    let stopped = false;
    async function check() {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const { data: response } = await inventoryApi.get("/stock-alerts", { signal });
        if (!stopped && !signal.aborted) { setData(response); setError(""); }
      } catch {
        if (!stopped && !signal.aborted) setError("Could not check current stock. Choose Refresh alerts to try again.");
      }
    }
    function visible() { if (document.visibilityState === "visible") check(); }
    check();
    const interval = setInterval(visible, 60000);
    window.addEventListener("focus", visible);
    return () => { stopped = true; controller?.abort(); clearInterval(interval); window.removeEventListener("focus", visible); };
  }, [refresh]);
  const alerts = data?.alerts ?? [];
  const out = alerts.filter((a) => a.quantity === 0).length;
  const low = alerts.length - out;
  const covered = alerts.filter((a) => a.suggestedQuantity === 0).length;
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = alerts.filter((a) => (filter === "all" || (filter === "out" ? a.quantity === 0 : filter === "low" ? a.quantity > 0 : a.suggestedQuantity === 0))
    && terms.every((term) => `${a.name} ${a.sku}`.toLowerCase().includes(term)));
  const visibleAlerts = compact ? alerts.slice(0, 3) : filtered;
  const groups = [
    { name: "Out of stock", description: "No units available to sell.", items: visibleAlerts.filter((a) => a.quantity === 0) },
    { name: "Running low", description: "Stock has reached its alert level.", items: visibleAlerts.filter((a) => a.quantity > 0) },
  ];
  return <section className="mt-6 space-y-5" aria-label="Stock alerts">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-heading text-2xl">{compact ? "Stock alerts" : "Stock overview"}</h2>
        <p className="mt-1 text-gray-300">{compact ? "Items that need your attention." : "Start with empty stock, then review items running low."}</p>
      </div>
      <button type="button" className="min-h-11 rounded-card border border-gray-600 bg-panel px-4 font-semibold" onClick={() => setRefresh((n) => n + 1)}>Refresh alerts</button>
    </div>
    {error && <p role="alert" className="rounded-card border border-warning/60 bg-panel p-4 text-[#F6A59F]">{error} {data && "The list below is from the last successful check."}</p>}
    {!data && !error && <p role="status">Checking stock…</p>}
    {data && <>
      <div className={`grid grid-cols-2 gap-3 ${compact ? "" : "lg:grid-cols-4"}`}>
        {[
          { id: "all", label: "All alerts", count: alerts.length, color: "text-white" },
          { id: "out", label: "Out of stock", count: out, color: "text-[#F6A59F]" },
          { id: "low", label: "Running low", count: low, color: "text-amber" },
          { id: "covered", label: "Covered by orders", count: covered, color: "text-[#BBD8A3]" },
        ].map((tile) => compact ? <div key={tile.id} className="rounded-card border border-gray-700 bg-panel p-4">
          <p className={`font-heading text-3xl ${tile.color}`}>{tile.count}</p><p className="text-sm text-gray-200">{tile.label}</p>
        </div> : <button key={tile.id} type="button" aria-pressed={filter === tile.id} onClick={() => setFilter(tile.id)}
          className={`rounded-card border bg-panel p-4 text-left ${filter === tile.id ? "border-amber ring-1 ring-amber" : "border-gray-700 hover:border-gray-500"}`}>
          <span className={`block font-heading text-4xl ${tile.color}`}>{tile.count}</span>
          <span className="block mt-1 text-base font-semibold">{tile.label}</span>
        </button>)}
      </div>
      {!compact && <div className="rounded-card border border-gray-700 bg-panel p-4">
        <label htmlFor="stock-alert-search" className="block font-semibold">Find a product</label>
        <div className="mt-2 flex gap-2">
          <input id="stock-alert-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Type product name or SKU"
            className="min-h-11 min-w-0 w-full rounded-card border border-gray-600 bg-gunmetal px-3 text-base" />
          {(search || filter !== "all") && <button type="button" className="min-h-11 px-3 text-amber underline" onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</button>}
        </div>
        <p className="mt-2 text-sm text-gray-300" role="status">Showing {filtered.length} of {alerts.length} products needing attention.</p>
      </div>}
      <p className="text-sm text-gray-300">Last checked {new Date(data.checkedAt).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })}. Updates every minute while visible.{!compact && " Select a summary above to filter the list."}</p>
    </>}
    {data && !alerts.length && <p role="status" className="rounded-card border border-gray-700 bg-panel p-5 text-[#BBD8A3]">All clear. No low-stock products right now.</p>}
    {data && alerts.length > 0 && !visibleAlerts.length && <p role="status" className="rounded-card border border-gray-700 bg-panel p-5">No products match these filters. Try another name or choose Clear filters.</p>}
    {groups.filter((group) => group.items.length).map((group) => <div key={group.name} className="space-y-3">
      {!compact && <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className={`font-heading text-2xl ${group.name === "Out of stock" ? "text-[#F6A59F]" : "text-amber"}`}>{group.name} · {group.items.length}</h3>
        <p className="text-sm text-gray-300">{group.description}</p>
      </div>}
      <div className={compact ? "space-y-3" : "grid gap-4 md:grid-cols-2"}>
        {group.items.map((a) => <article key={a.id} className={`flex flex-col gap-4 rounded-card border border-l-4 bg-panel p-4 sm:p-5 ${a.quantity === 0 ? "border-gray-700 border-l-[#F6A59F]" : "border-gray-700 border-l-amber"}`}>
          <div>
            <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${a.quantity === 0 ? "bg-warning/15 text-[#F6A59F]" : "bg-amber/15 text-amber"}`}>{a.quantity === 0 ? "Out of stock" : "Low stock"}</span>
            <h4 className="mt-3 break-words font-heading text-xl">{a.name}</h4>
            <p className="mt-1 break-all text-sm text-gray-300">{a.sku}</p>
          </div>
          <dl className="grid grid-cols-3 gap-2 rounded-card bg-gunmetal p-3">
            <div><dt className="text-sm text-gray-300">Available</dt><dd className={`mt-1 font-heading text-3xl ${a.quantity === 0 ? "text-[#F6A59F]" : "text-amber"}`}>{a.quantity.toLocaleString()}</dd></div>
            <div><dt className="text-sm text-gray-300">On order</dt><dd className="mt-1 font-heading text-3xl">{a.onOrder.toLocaleString()}</dd></div>
            <div><dt className="text-sm text-gray-300">Order next</dt><dd className="mt-1 font-heading text-3xl text-amber">{a.suggestedQuantity.toLocaleString()}</dd></div>
          </dl>
          {a.suggestedQuantity === 0 ? <div className="mt-auto space-y-2">
            <p className="text-sm text-[#BBD8A3]">Covered by existing orders. Check their delivery progress.</p>
            <Link to="/restocking" className="inline-flex min-h-11 items-center text-amber underline">View purchase orders</Link>
          </div> : !a.suppliers.length ? <div className="mt-auto space-y-2">
            <p className="text-sm text-gray-300">Assign a supplier before ordering this item.</p>
            <Link to="/restocking" className="inline-flex min-h-11 items-center text-amber underline">Manage supplier products</Link>
          </div> : <div className="mt-auto space-y-2">
            <p className="text-base">Suggested order: <strong>{a.suggestedQuantity.toLocaleString()} {a.suggestedQuantity === 1 ? "unit" : "units"}</strong></p>
            <Link to={`/restocking?reorder=${a.id}`} className={`inline-flex min-h-11 w-full items-center justify-center rounded-card bg-amber px-3 text-center font-semibold text-gunmetal ${error ? "pointer-events-none opacity-50" : ""}`} aria-disabled={!!error} tabIndex={error ? -1 : undefined}>Prepare supplier order</Link>
          </div>}
          {!compact && <details className="border-t border-gray-700 pt-3 text-sm text-gray-300">
            <summary className="cursor-pointer py-1 text-amber">How is this quantity suggested?</summary>
            <p className="mt-2">Low-stock alert: {a.lowStockAt} units. Suggested stock level: {a.target} units.</p>
            <p className="mt-1">{a.target} target − {a.quantity} available − {a.onOrder} on order = {a.suggestedQuantity} to order (minimum 0).</p>
            <p className="mt-1">On order includes draft, sent, and partially received purchase orders. Review before ordering.</p>
          </details>}
        </article>)}
      </div>
    </div>)}
    {compact && <Link to="/stock-alerts" className="inline-flex min-h-11 items-center text-amber underline">View all stock alerts</Link>}
    {!compact && <Link to="/restocking" className="inline-flex min-h-11 items-center text-amber underline">View purchase orders and deliveries</Link>}
  </section>;
}
