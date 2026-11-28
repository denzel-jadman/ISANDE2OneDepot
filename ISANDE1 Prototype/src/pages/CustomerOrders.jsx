import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import BackLink from "../components/BackLink.jsx";
import { inventoryApi } from "../inventoryApi.js";
import { currentStage } from "./CustomerOrderStatus.jsx";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export default function CustomerOrders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    inventoryApi.get("/my-orders", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setData(data);
    }).catch(() => { if (!controller.signal.aborted) setError("Could not load your orders. Choose Refresh orders to try again."); });
    return () => controller.abort();
  }, [refresh]);
  async function older() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { data: response } = await inventoryApi.get("/my-orders", { params: { before: data.next } });
      setData((old) => ({ ...response, orders: [...old.orders, ...response.orders] }));
    } catch { setError("Could not load older orders. Try again."); }
    finally { setBusy(false); }
  }
  return <><Navbar /><main className="mx-auto max-w-3xl space-y-4 px-5 py-7">
    <BackLink to="/shop">Back to shop</BackLink><h1 className="font-heading text-3xl">My orders</h1>
    <p className="text-gray-300">Orders placed while signed in to this account. Earlier guest orders remain accessible through their private links.</p>
    <button disabled={busy} className="min-h-11 rounded-card border border-gray-700 px-4" onClick={() => setRefresh((n) => n + 1)}>Refresh orders</button>
    {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    {!data && !error && <p role="status">Loading your orders…</p>}
    {data?.orders.length === 0 && <p>No orders placed with this account yet. <Link to="/shop" className="text-amber underline">Browse the shop</Link></p>}
    {data?.orders.map((o) => <article key={o.id} className="space-y-3 rounded-card border border-gray-700 bg-panel p-5">
      <h2 className="font-heading text-xl">{o.reference}</h2><p className="text-sm text-gray-300">{new Date(o.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
      <p className="font-semibold text-amber">{currentStage(o)[0]}</p>
      {o.items.map((i) => <p key={i.id} className="flex flex-wrap justify-between gap-2"><span>{i.quantity} × {i.name}</span><span>{money.format(Number(i.price) * i.quantity)}</span></p>)}
      <p>Products: {money.format(o.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0))} · Delivery: {money.format(o.deliveryFee ?? 0)}</p>
      <Link to={`/order-status#${o.requestId}`} className="inline-flex min-h-11 items-center rounded-card bg-amber px-4 font-semibold text-gunmetal">View payment and delivery details</Link>
      {o.confirmedAt && o.driverLink && !o.completedAt && <a className="block min-h-11 py-3 text-amber underline" href={o.driverLink} target="_blank" rel="noopener noreferrer">Track Maxim driver</a>}
    </article>)}
    {data?.next && <button disabled={busy} className="min-h-11 rounded-card border border-gray-700 px-4" onClick={older}>{busy ? "Loading…" : "Show older orders"}</button>}
  </main></>;
}
