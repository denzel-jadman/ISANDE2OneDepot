import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../inventoryApi.js";

export default function StockAlerts({ compact = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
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
  return <section className="mt-6 space-y-4 rounded-card border border-amber/50 bg-panel p-5" aria-label="Stock alerts">
    <h2 className="font-heading text-2xl">Stock alerts{data ? ` · ${alerts.length} products` : ""}</h2>
    <p className="text-gray-300">Suggestions aim for twice the low-stock threshold, with a minimum of 1. Current stock and outstanding draft or sent orders are deducted. Review quantities before ordering.</p>
    <button type="button" className="min-h-11 rounded-card border border-gray-700 px-4" onClick={() => setRefresh((n) => n + 1)}>Refresh alerts</button>
    {error && <p role="alert" className="text-[#F6A59F]">{error} {data && "The list below is from the last successful check."}</p>}
    {!data && !error && <p role="status">Checking stock…</p>}
    {data && <p className="text-sm text-gray-300">{alerts.filter((a) => a.quantity === 0).length} out of stock · {alerts.filter((a) => a.quantity > 0).length} low stock. Checked {new Date(data.checkedAt).toLocaleTimeString()}. Updates every minute while this page is visible.</p>}
    {data && !alerts.length && <p role="status">No low-stock products right now.</p>}
    {(compact ? alerts.slice(0, 3) : alerts).map((a) => <article key={a.id} className="space-y-2 rounded-card border border-gray-700 bg-gunmetal p-4">
      <h3 className="font-heading text-xl">{a.name}</h3>
      <p className="text-sm text-gray-300">{a.sku}</p>
      <p className={`font-semibold ${a.quantity === 0 ? "text-[#F6A59F]" : "text-amber"}`}>{a.quantity === 0 ? "Out of stock" : "Low stock"} · {a.quantity} available · threshold {a.lowStockAt}</p>
      <p>Target {a.target} − available {a.quantity} − planned or ordered {a.onOrder} = <strong>order {a.suggestedQuantity}</strong></p>
      {a.suggestedQuantity === 0 ? <p className="text-gray-300">Existing orders cover this target. Check Restocking for delivery progress.</p>
        : !a.suppliers.length ? <Link to="/restocking" className="inline-flex min-h-11 items-center text-amber underline">Assign this product in Manage supplier products</Link>
          : <Link to={`/restocking?reorder=${a.id}`} className={`inline-flex min-h-11 items-center rounded-card bg-amber px-4 font-semibold text-gunmetal ${error ? "pointer-events-none opacity-50" : ""}`} aria-disabled={!!error} tabIndex={error ? -1 : undefined}>Prepare supplier order</Link>}
    </article>)}
    {compact && <Link to="/stock-alerts" className="inline-flex min-h-11 items-center text-amber underline">View all stock alerts</Link>}
    {!compact && <Link to="/restocking" className="inline-flex min-h-11 items-center text-amber underline">View purchase orders and deliveries</Link>}
  </section>;
}
