import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import { inventoryApi } from "../inventoryApi.js";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const dayLabel = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", day: "numeric", month: "short", year: "numeric",
});
const dateInput = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila" });

export default function DailySalesReport() {
  const [range, setRange] = useState(() => {
    const today = dateInput.format(new Date());
    return { from: today, to: today };
  });
  const [requested, setRequested] = useState(range);
  const [days, setDays] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.get("/reports/daily-sales", { params: requested, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) { setDays(data.days); setTopProducts(data.topProducts); }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.response?.data?.error ?? "Could not load sales. Try again.");
      });
    return () => controller.abort();
  }, [requested]);

  function submit(event) {
    event.preventDefault();
    setDays(null);
    setError("");
    setRequested({ ...range });
  }

  const totals = ["walkIn", "online", "repairParts"].map((channel) => ({
    channel,
    amount: (days ?? []).reduce((sum, day) => sum + BigInt(day[channel].amount.replace(".", "")), 0n),
    transactions: (days ?? []).reduce((sum, day) => sum + day[channel].transactions, 0),
  }));
  const gross = totals.reduce((sum, row) => sum + row.amount, 0n);
  const amountLabel = (cents) => money.format(Number(cents) / 100);

  return (
    <>
      <InventoryNavbar />
      <main className="sales-report-print mx-auto max-w-5xl space-y-4 px-5 py-7">
        <h1 className="font-heading text-3xl">Sales dashboard</h1>
        <p className="text-gray-300">Walk-in sales count on the day they are recorded. Online orders count when completed. Amounts cover products only and exclude delivery fees and demo checkout orders.</p>
        <form onSubmit={submit} className="guided-form flex flex-wrap items-end gap-3 rounded-card bg-panel p-4 print:hidden">
          <label className="grid gap-1 text-sm font-semibold">
            Start date
            <input type="date" required value={range.from} max={range.to || undefined}
              onChange={(event) => setRange({ ...range, from: event.target.value })}
              className="min-h-11 rounded-card border border-gray-700 bg-gunmetal px-3 text-base" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            End date
            <input type="date" required value={range.to} min={range.from || undefined}
              onChange={(event) => setRange({ ...range, to: event.target.value })}
              className="min-h-11 rounded-card border border-gray-700 bg-gunmetal px-3 text-base" />
          </label>
          <button className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal">Show sales</button>
          <p className="w-full text-sm text-gray-300">Up to 31 days per report. Dates use Philippine time.</p>
        </form>
        {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
        {!days && !error && <p role="status">Loading sales…</p>}
        {days && <>
          <p className="font-semibold">Sales summary · {requested.from} to {requested.to} · Philippine dates</p>
          <div className="flex flex-wrap gap-4 print:hidden">
            <button className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal" onClick={() => window.print()}>Print or save report</button>
            <Link className="inline-flex min-h-11 items-center text-amber underline" to="/order-requests">Review online orders</Link>
            <Link className="inline-flex min-h-11 items-center text-amber underline" to="/stock-alerts">View stock alerts</Link>
          </div>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Sales totals">
            <article className="rounded-card border border-gray-700 bg-panel p-4"><h2 className="font-semibold">Total merchandise sales</h2><p className="mt-2 text-2xl font-semibold text-amber">{amountLabel(gross)}</p><p className="text-sm text-gray-300">Products only · not profit</p></article>
            {totals.map((row, i) => <article key={row.channel} className="rounded-card border border-gray-700 bg-panel p-4"><h2 className="font-semibold">{["Walk-in sales", "Completed online orders", "Repair parts"][i]}</h2><p className="mt-2 text-2xl font-semibold">{amountLabel(row.amount)}</p><p className="text-sm text-gray-300">{row.transactions} recorded {row.transactions === 1 ? "transaction" : "transactions"}</p></article>)}
          </section>
          <section className="rounded-card border border-gray-700 bg-panel p-4">
            <h2 className="font-heading text-2xl">Top-selling products</h2>
            <p className="my-2 text-sm text-gray-300">Top five by units sold across walk-in sales, completed online orders, and repair parts in this date range.</p>
            {!topProducts.length && <p>No sales recorded for this period.</p>}
            <ol className="space-y-3">{topProducts.map((product, i) => <li key={product.productId} className="flex flex-wrap justify-between gap-2 border-b border-gray-700 py-2"><div><p className="font-semibold">{i + 1}. {product.name}</p><p className="text-sm text-gray-300">{product.sku} · {product.quantity} units</p></div><p>{money.format(product.amount)}</p></li>)}</ol>
          </section>
          <h2 className="font-heading text-2xl">Daily sales breakdown</h2>
        </>}
        {days && <div className="overflow-x-auto rounded-card bg-panel">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="sr-only">Daily sales by channel</caption>
            <thead className="bg-gunmetal">
              <tr>
                <th scope="col" className="p-3">Date</th>
                <th scope="col" className="p-3">Walk-in sales</th>
                <th scope="col" className="p-3">Completed online orders</th>
                <th scope="col" className="p-3">Repair parts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {days.map(({ date, walkIn, online, repairParts }) => <tr key={date}>
                <th scope="row" className="p-3 font-medium">{dayLabel.format(new Date(date + "T00:00:00+08:00"))}</th>
                <td className="p-3">
                  <p>{money.format(walkIn.amount)}</p>
                  <p className="text-sm text-gray-300">{walkIn.transactions} {walkIn.transactions === 1 ? "sale" : "sales"}</p>
                </td>
                <td className="p-3">
                  <p>{money.format(online.amount)}</p>
                  <p className="text-sm text-gray-300">{online.transactions} {online.transactions === 1 ? "order" : "orders"}</p>
                </td>
                <td className="p-3">
                  <p>{money.format(repairParts.amount)}</p>
                  <p className="text-sm text-gray-300">{repairParts.transactions} {repairParts.transactions === 1 ? "entry" : "entries"}</p>
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </main>
    </>
  );
}
