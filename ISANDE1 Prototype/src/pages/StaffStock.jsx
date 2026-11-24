import { useEffect, useState } from "react";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import { inventoryApi } from "../inventoryApi.js";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

export default function StaffStock() {
  const [products, setProducts] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setProducts(null);
    inventoryApi.get("/products", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setProducts(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load stock. Choose Refresh stock to try again.");
    });
    return () => controller.abort();
  }, [refresh]);
  const text = query.trim().toLowerCase();
  const shown = products?.filter((product) => `${product.name} ${product.sku}`.toLowerCase().includes(text)
    && (filter === "all" || (filter === "out" ? product.quantity === 0 : product.quantity > 0 && product.quantity <= product.lowStockAt)));
  return <>
    <InventoryNavbar />
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-7">
      <h1 className="font-heading text-3xl">Check stock</h1>
      <p className="text-gray-300">Look up available quantities and selling prices. Ask the owner to correct a product or stock count.</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 font-semibold">Search by name or SKU
          <input className="mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-panel px-3" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="font-semibold">Stock filter
          <select className="mt-1 block min-h-11 rounded-card border border-gray-700 bg-panel px-3" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All products</option><option value="low">Low stock</option><option value="out">Out of stock</option>
          </select>
        </label>
        <button disabled={!products && !error} className="min-h-11 rounded-card border border-gray-700 px-4 disabled:opacity-50" onClick={() => setRefresh((n) => n + 1)}>Refresh stock</button>
      </div>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
      {!products && !error && <p role="status">Loading current stock…</p>}
      {shown?.length === 0 && <p>No products match your search.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {shown?.map((product) => <article key={product.id} className="rounded-card border border-gray-700 bg-panel p-4">
          <h2 className="font-heading text-xl">{product.name}</h2>
          <p className="text-sm text-gray-300">{product.sku} · {product.category}</p>
          <p className="mt-2 font-semibold">{money.format(Number(product.price))} · {product.quantity} available</p>
          <p className={`mt-2 font-semibold ${product.quantity === 0 ? "text-[#F6A59F]" : product.quantity <= product.lowStockAt ? "text-amber" : "text-olive"}`}>
            {product.quantity === 0 ? "Out of stock" : product.quantity <= product.lowStockAt ? "Low stock" : "In Stock"}
          </p>
        </article>)}
      </div>
    </main>
  </>;
}
