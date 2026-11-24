import { useState } from "react";
import { inventoryApi } from "../inventoryApi.js";

export default function SupplierCatalog({ suppliers, products, onSaved }) {
  const [selected, setSelected] = useState("");
  const [ids, setIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    if (busy || !selected) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await inventoryApi.put(`/suppliers/${selected}/products`, { productIds: ids });
      await onSaved();
      setMessage("Supplier product list saved.");
    } catch (err) {
      setError(err.response?.data?.error ?? "Could not save the supplier product list. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="mb-5 rounded-card border border-gray-700 bg-panel p-4">
    <summary className="cursor-pointer font-semibold">Manage supplier products</summary>
    <form onSubmit={save} className="mt-3 space-y-3">
      <fieldset disabled={busy} className="space-y-3">
        <label className="block font-semibold">Supplier catalog
          <select className="mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-gunmetal px-3" value={selected}
            onChange={(event) => {
              const id = event.target.value;
              setSelected(id);
              setIds(products.filter((product) => product.availableSuppliers?.some((entry) =>
                entry.supplierId === Number(id))).map(({ id }) => id));
              setMessage("");
              setError("");
            }}>
            <option value="">Select a supplier</option>
            {suppliers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {selected && <>
          <p className="text-sm text-gray-300">Select products this supplier carries. A product can be supplied by more than one supplier.</p>
          <div className="max-h-72 overflow-y-auto rounded-card bg-gunmetal p-3">
            {products.map(({ id, name, sku }) => <label key={id} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={ids.includes(id)} onChange={(event) => setIds((current) =>
                event.target.checked ? [...current, id] : current.filter((value) => value !== id))} />
              <span>{name} <span className="text-gray-300">({sku})</span></span>
            </label>)}
          </div>
          <button className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal">Save supplier products</button>
        </>}
      </fieldset>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    </form>
  </details>;
}
