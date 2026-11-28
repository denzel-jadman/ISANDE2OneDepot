import { useState } from "react";

export default function PurchaseProductPicker({ products, value, onChange, ...field }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = products.find((product) => String(product.id) === String(value));
  const label = (product) => `${product.sku} — ${product.name}`;
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = products.filter((product) => terms.every((term) => label(product).toLowerCase().includes(term)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const listId = `${field.id}-options`;

  function choose(product) {
    onChange(String(product.id));
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="relative mt-1" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setQuery(""); }
    }}>
      <div className="flex bg-panel border border-gray-700 rounded-card">
        <input {...field} role="combobox" aria-autocomplete="list" aria-expanded={open}
          aria-controls={listId} aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].id}` : undefined}
          autoComplete="off" value={open ? query : selected ? label(selected) : ""}
          placeholder="Select or type a product name / SKU"
          onFocus={() => { setOpen(true); setQuery(""); setActive(0); }}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); onChange(""); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { event.preventDefault(); setOpen(false); setQuery(""); }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              const next = Math.max(0, Math.min(matches.length - 1, open ? active + (event.key === "ArrowDown" ? 1 : -1) : 0));
              setActive(next);
              requestAnimationFrame(() => document.getElementById(`${listId}-${matches[next]?.id}`)?.scrollIntoView({ block: "nearest" }));
            }
            if (event.key === "Enter" && open) { event.preventDefault(); if (matches[active]) choose(matches[active]); }
          }} className="w-full min-w-0 bg-transparent rounded-card px-3 py-2 text-base" />
        <button type="button" aria-label="Show product dropdown" aria-expanded={open}
          onClick={() => { setOpen(!open); setQuery(""); setActive(0); }} className="px-4 text-amber">▾</button>
      </div>
      {open && <ul id={listId} role="listbox" aria-label="Products" className="absolute z-30 max-h-64 overflow-auto w-full bg-panel border border-gray-600 rounded-card shadow-xl mt-1">
        {matches.map((product, index) => <li key={product.id} id={`${listId}-${product.id}`} role="option"
          aria-selected={String(product.id) === String(value)}
          onMouseDown={(event) => event.preventDefault()} onClick={() => choose(product)} onMouseEnter={() => setActive(index)}
          className={`cursor-pointer px-3 py-3 border-b border-gray-700 ${active === index ? "bg-gray-700" : ""}`}>
          <span className="block text-base">{label(product)}</span>
          <span className="text-sm text-gray-300">{product.quantity} in stock</span>
        </li>)}
        {!matches.length && <li className="px-3 py-3 text-gray-300">No matching products for this supplier.</li>}
      </ul>}
    </div>
  );
}
