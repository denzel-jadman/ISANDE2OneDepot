import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import { inventoryApi } from "../inventoryApi.js";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

function StockPhoto({ product }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [product.photoPath]);
  const image = product.photoPath && !failed;
  return image ? <a href={product.photoPath} target="_blank" rel="noreferrer" aria-label={`Open photo for ${product.name}`} className="shrink-0 rounded-card border border-gray-700 bg-gunmetal p-1">
    <img src={product.photoPath} alt={product.name} loading="lazy" onError={() => setFailed(true)} className="h-20 w-20 object-contain sm:h-24 sm:w-24" />
  </a> : <div className="flex h-[90px] w-[90px] shrink-0 items-center justify-center rounded-card border border-gray-700 bg-gunmetal px-2 text-center text-sm text-gray-400 sm:h-[106px] sm:w-[106px]">No photo</div>;
}

export default function StaffStock() {
  const [products, setProducts] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [category, setCategory] = useState("");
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
  const items = products ?? [];
  const categories = [...new Set(items.map((product) => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const low = (product) => product.quantity > 0 && product.quantity <= product.lowStockAt;
  const healthy = (product) => product.quantity > product.lowStockAt;
  const groups = [
    { id: "all", label: "All products", count: items.length, color: "text-white" },
    { id: "in", label: "In Stock", count: items.filter(healthy).length, color: "text-[#BBD8A3]" },
    { id: "low", label: "Low stock", count: items.filter(low).length, color: "text-amber" },
    { id: "out", label: "Out of stock", count: items.filter((product) => product.quantity === 0).length, color: "text-[#F6A59F]" },
  ];
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((product) => terms.every((term) => `${product.name} ${product.sku}`.toLowerCase().includes(term))
    && (!category || product.category === category)
    && (filter === "all" || (filter === "out" ? product.quantity === 0 : filter === "in" ? healthy(product) : low(product))))
    .sort((a, b) => a.name.localeCompare(b.name));
  const hasFilters = query || category || filter !== "all";
  function clearFilters() { setQuery(""); setCategory(""); setFilter("all"); }
  return <>
    <InventoryNavbar />
    <main className="mx-auto max-w-6xl space-y-5 px-5 py-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl">Products & stock</h1>
          <p className="mt-2 text-gray-300">Find an item, check its price, and see how many are available.</p>
        </div>
        <Link to="/walk-in-sales" state={{ backTo: "/products" }} className="inline-flex min-h-11 items-center rounded-card bg-amber px-4 font-semibold text-gunmetal">Record a walk-in sale</Link>
      </div>
      <div role="group" aria-label="Filter by stock" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {groups.map((group) => <button key={group.id} type="button" aria-pressed={filter === group.id} disabled={!products}
          onClick={() => setFilter(group.id)} className={`rounded-card border bg-panel p-4 text-left disabled:opacity-60 ${filter === group.id ? "border-amber ring-1 ring-amber" : "border-gray-700 hover:border-gray-500"}`}>
          <span className={`block font-heading text-3xl ${group.color}`}>{products ? group.count : "—"}</span>
          <span className="mt-1 block font-semibold">{group.label}</span>
        </button>)}
      </div>
      <div className="space-y-3 rounded-card border border-gray-700 bg-panel p-4 sm:p-5">
        <div className="grid items-end gap-3 md:grid-cols-[1fr_240px_auto]">
          <label className="min-w-0 font-semibold">Search by name or SKU
            <input type="search" className="mt-2 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3 text-base" value={query}
              onChange={(event) => setQuery(event.target.value)} placeholder="Start typing a product name or SKU" />
          </label>
          <label className="min-w-0 font-semibold">Category
            <select aria-label="Category" className="mt-2 min-h-11 w-full rounded-card border border-gray-600 bg-gunmetal px-3 text-base" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>{categories.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <button type="button" disabled={!products && !error} className="min-h-11 rounded-card border border-gray-600 px-4 font-semibold disabled:opacity-50" onClick={() => setRefresh((n) => n + 1)}>Refresh stock</button>
        </div>
        {products && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p role="status" className="text-gray-300">Showing {shown.length} of {products.length} products · A–Z</p>
          {hasFilters && <button type="button" onClick={clearFilters} className="min-h-11 text-amber underline">Clear filters</button>}
        </div>}
      </div>
      {error && <p role="alert" className="rounded-card border border-warning/60 bg-panel p-4 text-[#F6A59F]">{error}</p>}
      {!products && !error && <p role="status">Loading current stock…</p>}
      {products && !shown.length && <div className="space-y-2 rounded-card border border-gray-700 bg-panel p-6">
        <p className="font-semibold">{items.length ? "No products match these filters." : "No products have been added yet."}</p>
        {hasFilters ? <button type="button" onClick={clearFilters} className="min-h-11 text-amber underline">Clear filters and show all products</button>
          : <p className="text-gray-300">Ask the owner to add products to inventory.</p>}
      </div>}
      <div className="grid gap-4 md:grid-cols-2">
        {shown.map((product) => {
          const empty = product.quantity === 0;
          const limited = low(product);
          const tone = empty ? "text-[#F6A59F]" : limited ? "text-amber" : "text-[#BBD8A3]";
          const badge = empty ? "bg-warning/15 text-[#F6A59F]" : limited ? "bg-amber/15 text-amber" : "bg-olive/20 text-[#BBD8A3]";
          return <article key={product.id} className="flex flex-col gap-4 rounded-card border border-gray-700 bg-panel p-4 sm:p-5">
            <div className="flex items-start gap-4">
              <StockPhoto product={product} />
              <div className="min-w-0">
                <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${badge}`}>{empty ? "Out of stock" : limited ? "Low stock" : "In Stock"}</span>
                <h2 className="mt-2 break-words font-heading text-xl">{product.name}</h2>
                <p className="mt-1 break-all text-sm text-gray-300">{product.sku}</p>
              </div>
            </div>
            <p className="text-sm text-gray-300">{product.category || "Uncategorized"}</p>
            <dl className="mt-auto grid grid-cols-2 gap-4 rounded-card bg-gunmetal p-4">
              <div><dt className="text-sm text-gray-300">Selling price</dt><dd className="mt-1 break-words text-xl font-semibold">{money.format(Number(product.price))}</dd></div>
              <div className="text-right"><dt className="text-sm text-gray-300">Available units</dt><dd className={`mt-1 font-heading text-3xl ${tone}`}>{product.quantity.toLocaleString()}</dd></div>
            </dl>
          </article>;
        })}
      </div>
      {products && <p className="text-sm text-gray-300">Need a product detail or stock count corrected? Ask the owner.</p>}
    </main>
  </>;
}
