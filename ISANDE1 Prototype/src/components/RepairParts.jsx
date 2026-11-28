import { useEffect, useRef, useState } from "react";
import { inventoryApi } from "../inventoryApi.js";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const input = "mt-1 w-full rounded-card border border-gray-700 bg-gunmetal p-3";

export function RecordedRepairParts({ sales = [] }) {
  if (!sales.some((sale) => !sale.voidedAt)) return null;
  return <section className="space-y-2 rounded-card bg-gunmetal p-3">
    <h3 className="font-semibold">Parts recorded</h3>
    <ul className="space-y-1 text-sm">
      {sales.filter((sale) => !sale.voidedAt).flatMap(({ items }) => items.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-x-3">
        <span>{item.quantity} × {item.name}</span>
        <span>{money.format(Number(item.price) * item.quantity)}</span>
      </li>))}
    </ul>
  </section>;
}

export default function RepairParts({ ticket, disabled, onRecorded, onBusyChange }) {
  const storageKey = `onedepot_pending_repair_part_${ticket.id}`;
  const [pending, setPending] = useState(() => JSON.parse(sessionStorage.getItem(storageKey) || "null"));
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const inRepair = ticket.status === "IN_REPAIR";

  useEffect(() => {
    if (!inRepair) return;
    const controller = new AbortController();
    inventoryApi.get("/catalog", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setProducts(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load shop stock. Refresh stock to try again.");
      });
    return () => controller.abort();
  }, [inRepair, refresh]);

  const product = products.find(({ id }) => String(id) === selected);
  const matches = products.filter(({ sku, name, quantity }) => quantity > 0
    && `${name} ${sku}`.toLowerCase().includes(search.trim().toLowerCase()));
  const valid = product && /^[1-9]\d*$/.test(quantity) && Number(quantity) <= product.quantity;

  async function record(event) {
    event.preventDefault();
    if (disabled || saving.current || (!pending && (!valid || !inRepair))) return;
    saving.current = true;
    setBusy(true);
    onBusyChange(true);
    setError("");
    setMessage("");
    const sale = pending ?? {
      requestId: crypto.randomUUID(),
      items: [{ productId: product.id, quantity: Number(quantity), price: String(product.price) }],
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(sale));
      setPending(sale);
      const { data } = await inventoryApi.post(`/assigned-repairs/${ticket.id}/parts`, sale);
      onRecorded(data);
      setMessage(`Part recorded as shop sale ${data.reference}.`);
      clearPending();
      setSelected("");
      setSearch("");
      setQuantity("1");
      setProducts([]);
      setRefresh((value) => value + 1);
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === "SALE_CHANGED" || code === "REPAIR_CHANGED") {
        clearPending();
        setProducts([]);
        setRefresh((value) => value + 1);
      }
      setError(err.response?.data?.error ?? "Could not confirm the part sale. Retry the same entry.");
    } finally {
      saving.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }

  function clearPending() {
    sessionStorage.removeItem(storageKey);
    setPending(null);
  }

  if (!inRepair && !pending && !message && !error) return null;
  return <form className="space-y-3 rounded-card border border-gray-700 p-3" onSubmit={record}>
    <h3 className="font-semibold">Record a shop part used</h3>
    <p className="text-sm text-gray-300">Recording a part deducts stock and saves a shop sale at the listed price.</p>
    {pending && <p className="text-sm text-gray-300">Retry to check whether this part sale was saved.</p>}
    {inRepair && !pending && <fieldset disabled={busy || disabled} className="space-y-2">
      <label className="block text-sm font-semibold">Find a part by name or SKU
        <input type="search" className={input} value={search} onChange={(event) => {
          setSearch(event.target.value);
          setSelected("");
        }} />
      </label>
      {search.trim() && <label className="block text-sm font-semibold">Part
        <select value={selected} className={input} onChange={(event) => setSelected(event.target.value)}>
          <option value="">{matches.length ? "Select a part" : "No matching parts in stock"}</option>
          {matches.slice(0, 25).map(({ id, name, sku }) => <option key={id} value={id}>{name} ({sku})</option>)}
        </select>
      </label>}
      {product && <>
        <p className="text-sm">{product.quantity} in stock · {money.format(product.price)} each</p>
        <label className="block text-sm font-semibold">Quantity used
          <input type="number" min="1" max={product.quantity} className={`${input} max-w-28`} value={quantity}
            onChange={(event) => setQuantity(event.target.value)} />
        </label>
        {!valid && <p className="text-sm text-[#F6A59F]">Enter a whole number from 1 to {product.quantity}.</p>}
      </>}
      <button type="button" className="min-h-11 text-amber underline" onClick={() => {
        setError("");
        setProducts([]);
        setRefresh((value) => value + 1);
      }}>Refresh stock</button>
    </fieldset>}
    {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    {message && <p role="status">{message}</p>}
    {(inRepair || pending) && <button disabled={busy || disabled || (!pending && !valid)}
      className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
      {busy ? "Recording…" : pending ? "Retry part sale" : "Record part used"}
    </button>}
  </form>;
}
