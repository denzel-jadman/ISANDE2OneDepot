import { useEffect, useState } from "react";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import DriverLinkForm from "../components/DriverLinkForm.jsx";
import { inventoryApi } from "../inventoryApi.js";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const actionMessages = {
  review: "Request reviewed. Confirm the order when the customer agrees to proceed.",
  "request-proof": "The customer’s order page now asks them to upload a new receipt.",
  confirm: "Order confirmed. Stock was deducted. Prepare the order for pickup or delivery.",
  complete: "Order marked as completed.",
};

function orderStage(order) {
  if (order.completedAt) return "Completed";
  if (order.driverLink) return "Out for delivery";
  if (order.confirmedAt) return "Confirmed";
  if (order.proofNeedsReplacement) return "Waiting for new receipt";
  if (order.deliveryAddress) return order.reviewedAt ? "Payment verified" : "Verify payment";
  if (order.reviewedAt) return "Reviewed";
  return "New request";
}

export default function OrderRequests() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [filter, setFilter] = useState("active");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    inventoryApi.get("/customer-requests", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOrders(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err.response?.status !== 401) {
          setError("Could not load order requests. Refresh the list to try again.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
      return () => controller.abort();
  }, [refresh]);

  useEffect(() => { setExpanded({}); setConfirming(null); }, [filter]);

  async function updateOrder(order, action) {
    const { id } = order;
    setSaving(id);
    setFeedback(null);
    try {
      const { data } = await inventoryApi.patch(`/customer-requests/${id}/${action}`,
        order.proofSubmittedAt && { proofSubmittedAt: order.proofSubmittedAt });
      setOrders((current) => current.map((order) => order.id === id ? { ...order, ...data } : order));
      setConfirming(null);
      setFeedback({ id, message: order.deliveryAddress && action === "review"
        ? "Payment verified. Confirm the order to deduct stock and show confirmation to the customer."
        : actionMessages[action] });
    } catch (err) {
      if (err.response?.status !== 401) {
        setFeedback({ id, error: true, message: err.response?.data?.error ?? "Could not save the order update. Try again." });
      }
    } finally {
      setSaving(null);
    }
  }

    const filters = [
    { id: "active", label: "Active orders", matches: (order) => !order.completedAt },
    { id: "review", label: "Needs review", matches: (order) => !order.reviewedAt && !order.completedAt && !order.proofNeedsReplacement },
    { id: "confirm", label: "Ready to confirm", matches: (order) => order.reviewedAt && !order.confirmedAt && !order.completedAt },
    { id: "delivery", label: "To hand over", matches: (order) => order.confirmedAt && !order.completedAt },
    { id: "waiting", label: "Waiting for receipt", matches: (order) => !order.completedAt && !!order.proofNeedsReplacement },
    { id: "completed", label: "Completed", matches: (order) => !!order.completedAt },
    { id: "all", label: "All orders", matches: () => true },
  ];
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = orders.filter((order) => filters.find((item) => item.id === filter).matches(order)
    && terms.every((term) => `${order.reference} ${order.name} ${order.phone} ${order.items.map((item) => `${item.name} ${item.sku}`).join(" ")}`.toLowerCase().includes(term)))
    .sort((a, b) => filter === "completed" || filter === "all" ? b.id - a.id : a.id - b.id);

  return (
    <>
      <InventoryNavbar />
      <main className="mx-auto max-w-5xl px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl">Customer order requests</h1>
            <p className="mt-2 text-gray-300">Review requests and verify GCash receipts before confirming checkout orders.</p>
          </div>
          <button type="button" onClick={() => {
            setFeedback(null);
            setConfirming(null);
            setRefresh((value) => value + 1);
          }} disabled={loading || saving !== null}
            className="min-h-11 rounded-card border border-gray-700 px-4 font-semibold text-amber disabled:opacity-50">Refresh list</button>
        </div>

        <div role="group" aria-label="Order status filters" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {filters.slice(0, 4).map((group) => <button key={group.id} type="button" aria-pressed={filter === group.id} onClick={() => setFilter(group.id)}
            className={`rounded-card border bg-panel p-4 text-left ${filter === group.id ? "border-amber ring-1 ring-amber" : "border-gray-700"}`}>
            <span className="block font-heading text-3xl text-amber">{loading ? "—" : orders.filter(group.matches).length}</span><span className="mt-1 block font-semibold">{group.label}</span>
          </button>)}
        </div>
        <section aria-label="Find orders" className="mt-4 space-y-3 rounded-card border border-gray-700 bg-panel p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_240px]">
            <label className="min-w-0 font-semibold">Find an order<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Customer, phone, order number, or product" className="mt-1 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3" /></label>
            <label className="font-semibold">Show orders<select aria-label="Show orders" value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-1 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3">
              {filters.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
            </select></label>
          </div>
          {!loading && <p role="status" className="text-sm text-gray-300">{shown.length} matching orders · {filter === "completed" || filter === "all" ? "newest first" : "oldest first"}</p>}
          {(search || filter !== "active") && <button type="button" className="min-h-11 text-amber underline" onClick={() => { setSearch(""); setFilter("active"); }}>Clear filters</button>}
        </section>
        {error && <p role="alert" className="my-4 rounded-card border border-warning/60 p-3 text-[#F6A59F]">{error}</p>}
        {loading ? <p role="status" className="mt-5 text-gray-300">Loading requests…</p>
          : !error && !orders.length && <p className="mt-5 text-gray-300">No customer requests yet.</p>}
        {feedback && !shown.some((order) => order.id === feedback.id) && <p role={feedback.error ? "alert" : "status"} className="mt-4 rounded-card border border-gray-700 bg-panel p-4">{feedback.message} Completed orders are available under Show orders → Completed.</p>}
        <div className="mt-6 space-y-4">
          {!loading && orders.length > 0 && !shown.length && <p className="rounded-card border border-gray-700 bg-panel p-5">No orders match this view. Change the status or search to find an order.</p>}
          {shown.map((order) => (
            <article key={order.id} className="rounded-card border border-gray-700 bg-panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-xl">{order.reference}</h2>
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${order.completedAt ? "bg-olive/20 text-[#BBD8A3]" : "bg-amber/15 text-amber"}`}>{orderStage(order)}</span>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
                <div className="min-w-0"><p className="break-words text-xl font-semibold">{order.name}</p><p className="mt-1 text-gray-300">{order.phone}</p><p className="mt-1 text-sm text-gray-300">{new Date(order.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p></div>
                <div><p className="text-sm text-gray-300">Order total</p><p className="text-2xl font-semibold text-amber">{money.format(order.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, Number(order.deliveryFee ?? 0)))}</p><p className="mt-1 text-sm text-gray-300">{order.items.reduce((sum, item) => sum + item.quantity, 0)} units · {order.deliveryAddress ? "Maxim delivery" : "Order request"}</p></div>
              </div>
              <p className="mt-3 break-words text-sm text-gray-300">{order.items.slice(0, 2).map((item) => `${item.quantity} × ${item.name}`).join(" · ")}{order.items.length > 2 ? ` · +${order.items.length - 2} more products` : ""}</p>
              <p className="mt-4 rounded-card bg-gunmetal p-3 text-gray-200">{order.completedAt ? "Order fulfilled. The details remain available for reference." : order.proofNeedsReplacement ? "Waiting for the customer to upload a replacement receipt." : !order.reviewedAt ? order.deliveryAddress ? "Check the receipt and your GCash transactions before verifying payment." : "Review the requested items and contact the customer." : !order.confirmedAt ? "Ready for confirmation. Stock is deducted when you confirm." : order.driverLink ? "Rider is on the way. Mark delivered only after the customer receives the items." : "Prepare the items for handover or arrange a Maxim delivery."}</p>
              <button type="button" aria-expanded={!!expanded[order.id]} aria-controls={`order-details-${order.id}`} className="mt-4 min-h-11 rounded-card border border-gray-600 px-4 font-semibold text-amber" onClick={() => setExpanded((old) => ({ ...old, [order.id]: !old[order.id] }))}>
                {expanded[order.id] ? "Close order details" : order.completedAt ? "View completed order" : "Open order details & actions"}
              </button>
              <div id={`order-details-${order.id}`} hidden={!expanded[order.id]} className="mt-4 border-t border-gray-700 pt-2">
              {order.deliveryAddress && <div className="mt-3 space-y-1 text-sm text-gray-200">
                {order.demoPayment && <p className="font-semibold text-amber">Demo order</p>}
                <p className="font-semibold">Delivery address</p>
                <p className="whitespace-pre-wrap break-words">{order.deliveryAddress}</p>
              </div>}
              {order.note && <p className="mt-3 whitespace-pre-wrap break-words text-gray-200">{order.note}</p>}
              <ul className="mt-4 divide-y divide-gray-700 rounded-card bg-gunmetal">
                {order.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap justify-between gap-2 p-3">
                    <span>{item.quantity} × {item.name} <span className="text-sm text-gray-300">({item.sku})</span></span>
                    <span>{money.format(Number(item.price))} each</span>
                  </li>
                ))}
              </ul>
              {order.deliveryAddress && <div className="mt-3 space-y-1 text-sm">
                <p>Delivery fee (Maxim) {money.format(Number(order.deliveryFee))}</p>
                <p className="font-semibold">Total {money.format(order.items.reduce((sum, item) =>
                  sum + Number(item.price) * item.quantity, Number(order.deliveryFee)))}</p>
                <a href={`/api/inventory/customer-requests/${order.id}/proof`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold text-amber underline">Open GCash receipt (new tab)</a>
              </div>}
              {feedback?.id === order.id && (
                <p role={feedback.error ? "alert" : "status"}
                  className={`mt-4 rounded-card border border-gray-700 p-3 text-sm ${feedback.error ? "text-[#F6A59F]" : "text-gray-200"}`}>
                  {feedback.message}
                </p>
              )}
              {!order.reviewedAt && !order.proofNeedsReplacement && <div className="mt-4 space-y-2">
                <p className="text-sm text-gray-300">{order.deliveryAddress
                  ? order.demoPayment ? "Open the sample receipt to try the verification step."
                    : "Open the receipt and match the amount and reference with your GCash transaction history."
                  : "Check the requested items and contact details first."}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => updateOrder(order, "review")} disabled={saving !== null}
                    className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
                    {saving === order.id ? "Saving…" : order.deliveryAddress ? "Mark payment verified" : "Mark as reviewed"}
                  </button>
                  {order.deliveryAddress && <button type="button" onClick={() => updateOrder(order, "request-proof")} disabled={saving !== null}
                    className="min-h-11 rounded-card border border-gray-700 px-4 text-amber disabled:opacity-50">Request a new receipt</button>}
                </div>
              </div>}
              {order.reviewedAt && !order.confirmedAt && (
                <div className="mt-4 space-y-2">
                  {confirming === order.id ? (
                    <>
                      <p id={`confirm-order-${order.id}`} className="text-sm text-gray-200">
                        Confirm the order at the prices shown above and deduct these units from available stock.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => updateOrder(order, "confirm")} disabled={saving !== null}
                          aria-describedby={`confirm-order-${order.id}`}
                          className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
                          {saving === order.id ? "Confirming…" : "Confirm and deduct stock"}
                        </button>
                        <button type="button" onClick={() => { setConfirming(null); setFeedback(null); }}
                          disabled={saving !== null} className="min-h-11 rounded-card border border-gray-700 px-4">Cancel</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-gray-300">{order.deliveryAddress
                        ? "Confirm to update the customer’s order status and deduct stock."
                        : "Contact the customer to agree on payment and pickup or delivery before confirming."}</p>
                      <button type="button" onClick={() => { setConfirming(order.id); setFeedback(null); }} disabled={saving !== null}
                        className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">Confirm order</button>
                    </>
                  )}
                </div>
              )}
              {order.confirmedAt && !order.completedAt && (
                <div className="mt-4 space-y-2">
                  {order.deliveryAddress && <DriverLinkForm order={order}
                    disabled={saving !== null} onSaving={(busy) => setSaving(busy ? order.id : null)}
                    onSaved={(data) => setOrders((current) => current.map((item) => item.id === order.id ? { ...item, ...data } : item))} />}
                  <p className="text-sm text-gray-300">{order.deliveryAddress
                    ? "Pack the items, book a Maxim rider, then mark the order delivered once the customer receives it."
                    : "After handing the items to the customer or completing delivery, mark the order as completed."}</p>
                  <button type="button" onClick={() => updateOrder(order, "complete")} disabled={saving !== null}
                    className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
                    {saving === order.id ? "Saving…" : order.deliveryAddress ? "Mark as delivered" : "Mark as completed"}
                  </button>
                </div>
              )}
              </div>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}
