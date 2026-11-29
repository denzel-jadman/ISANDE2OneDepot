import { useRef, useState } from "react";
import { inventoryApi } from "../inventoryApi.js";
import ProductPhotoPicker from "./ProductPhotoPicker.jsx";
import { matchPhotoFiles, photoAccept, photoProblem, uploadPhoto } from "../productPhotos.js";

const files = [
  { key: "suppliers", label: "Suppliers" },
  { key: "inventory", label: "Opening inventory" },
];

const supplierColumns = [
  ["row", "Row"], ["name", "Name"], ["email", "Email"], ["phone", "Phone"],
];
const inventoryColumns = [
  ["row", "Row"], ["sku", "SKU"], ["name", "Name"], ["category", "Category"],
  ["price", "Price (₱)"], ["quantity", "Opening quantity"], ["lowStockAt", "Low-stock threshold"],
  ["supplier", "Supplier"],
];

function PreviewTable({ title, rows, columns }) {
  if (!rows.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left font-semibold">{title}</caption>
        <thead className="bg-gunmetal">
          <tr>{columns.map(([key, label]) => <th key={key} scope="col" className="p-2">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.row} className="border-b border-gray-700">
              {columns.map(([key]) => <td key={key} className="p-2 break-words">{row[key] ?? "—"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function InventoryImport({ onImported }) {
  const [selected, setSelected] = useState({});
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photoChoices, setPhotoChoices] = useState(() => Object.create(null));
  const [progress, setProgress] = useState("");
  const uploadedPhotos = useRef(new Map());

  function changeFile(key, file) {
    setSelected((current) => ({ ...current, [key]: file }));
    setReview(null);
    setError("");
    setResult(null);
    setPhotos([]);
    setPhotoChoices(Object.create(null));
    uploadedPhotos.current.clear();
  }

  function selectPhotos(fileList) {
    const incoming = Array.from(fileList);
    if (incoming.length + photos.length > 250) { setError("Choose up to 250 photos per import."); return false; }
    const invalid = incoming.find((file) => photoProblem(file));
    if (invalid) { setError(`${invalid.name}: ${photoProblem(invalid)}`); return false; }
    const next = [...photos, ...incoming];
    setPhotos(next);
    const matches = matchPhotoFiles(review.products, next);
    setPhotoChoices((current) => Object.assign(Object.create(null), matches, current));
    setError("");
    return true;
  }

  function choosePhoto(sku, file) {
    if (file && !photos.includes(file)) {
      if (photos.length >= 250) { setError("Choose up to 250 photos per import."); return; }
      setPhotos((current) => [...current, file]);
    }
    setPhotoChoices((current) => Object.assign(Object.create(null), current, { [sku]: file }));
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const importing = event.nativeEvent.submitter?.value === "commit";
    if (busy || (importing && (!review || review.issues.length))) return;

    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (importing) {
        const productPhotos = Object.create(null);
        const choices = Object.entries(photoChoices);
        let uploaded = 0;
        for (const [sku, file] of choices) {
          if (!file) { productPhotos[sku] = null; continue; }
          setProgress(`Uploading photo ${++uploaded} of ${choices.filter(([, value]) => value).length}…`);
          if (!uploadedPhotos.current.has(file)) {
            try { uploadedPhotos.current.set(file, await uploadPhoto(file)); }
            catch (err) { throw new Error(`Photo for ${sku}: ${err.response?.data?.error ?? err.message}`); }
          }
          productPhotos[sku] = uploadedPhotos.current.get(file);
        }
        setProgress("Saving products and their photos…");
        const { data } = await inventoryApi.post("/import/commit", { ...review.batch, productPhotos });
        setResult(data);
        setReview(null);
        setSelected({});
        setPhotos([]);
        setPhotoChoices(Object.create(null));
        uploadedPhotos.current.clear();
        form.reset();
        await onImported();
      } else {
        setReview(null);
        if (Object.values(selected).some((file) => file?.size > 128 * 1024)) {
          setError("Each CSV must be 128 KB or smaller.");
          return;
        }
        const batch = {
          suppliersCsv: await selected.suppliers?.text(),
          inventoryCsv: await selected.inventory?.text(),
        };
        const { data } = await inventoryApi.post("/import/preview", batch);
        setReview({ ...data, batch });
      }
    } catch (err) {
      if (err.response?.status === 401) return;
      const response = err.response?.data;
      setError(response?.error ?? err.message ?? "Could not process the import. Try again.");
      if (importing && response?.issues) setReview({ ...response, batch: review.batch });
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  return (
    <details className="bg-panel border border-gray-700 rounded-card p-4 mb-6">
      <summary className="cursor-pointer font-semibold">Import suppliers and opening inventory</summary>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <p className="text-sm text-gray-300">
          Use one or both CSV templates, with up to 250 rows per file. Enter verified quantities as whole numbers
          and prices in pesos without currency symbols. Leave the supplier blank if unknown, or use its exact name.
          Use the supplier CSV for new suppliers. A blank low-stock threshold defaults to 5.
          Photos are selected separately after Preview import. You do not need to put images or photo links in the CSV.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {files.map(({ key, label }) => (
            <div key={key}>
              <a className="text-amber underline text-sm" href={`/api/inventory/import/templates/${key}`} download>
                Download {label.toLowerCase()} template
              </a>
              <label className="block mt-2 text-sm">
                {label} CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy}
                  onChange={(event) => changeFile(key, event.target.files[0])}
                  className="block mt-1 max-w-full"
                />
              </label>
            </div>
          ))}
        </div>
        {error && !review && <p role="alert" className="text-warning text-sm">{error}</p>}
        {result && <p role="status" className="text-gray-200 text-sm">
          Imported {result.products} product(s) and {result.suppliers} supplier(s).
        </p>}
        {review && (
          <div className="space-y-3">
            {review.issues.length > 0 && (
              <div role="alert" className="border border-warning rounded-card p-3 text-sm">
                <p className="text-warning font-semibold">Fix these issues before importing.</p>
                <ul className="mt-2 list-disc pl-5">
                  {review.issues.map(({ file, row, message }, index) => (
                    <li key={index}>{files.find((entry) => entry.key === file)?.label} {row && `row ${row} — `}{message}</li>
                  ))}
                </ul>
              </div>
            )}
            <PreviewTable title="Suppliers" rows={review.suppliers} columns={supplierColumns} />
            <PreviewTable title="Opening inventory" rows={review.products} columns={inventoryColumns} />
            {review.products.length > 0 && <section aria-label="Product photos" className="space-y-4 border-t border-gray-700 pt-4">
              <h2 className="font-heading text-xl">Match product photos</h2>
              <p className="text-sm text-gray-300">Choose several photos together, or choose a photo beside each item.
                Photos named after the SKU or product name are matched when there is one clear match. Check every preview before importing.
                You can leave a product without a photo and add it later.</p>
              <label className="block text-sm font-semibold">Choose several photos
                <input type="file" multiple accept={photoAccept} disabled={busy} className="block mt-2 max-w-full"
                  onChange={(event) => { if (!selectPhotos(event.target.files)) event.target.value = ""; }} />
              </label>
              {photos.length > 0 && <p className="text-sm text-gray-300">{photos.length} photo file(s) available to match.</p>}
              <p className="text-sm text-gray-300">{review.products.filter((product) => photoChoices[product.sku]
                || (!Object.hasOwn(photoChoices, product.sku) && product.photoPath)).length} of {review.products.length} products have a photo selected.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {review.products.map((product) => <div key={product.row} className="rounded-card border border-gray-700 p-4 space-y-3">
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-sm text-gray-400">{product.sku} · CSV row {product.row}</p>
                  {photos.length > 0 && <label className="block text-sm">Select from chosen photos
                    <select aria-label={`Photo selection for ${product.name}`} disabled={busy} value={photoChoices[product.sku] ? String(photos.indexOf(photoChoices[product.sku])) : ""}
                      onChange={(event) => choosePhoto(product.sku, event.target.value === "" ? null : photos[Number(event.target.value)])}
                      className="mt-1 w-full rounded-card bg-gunmetal border border-gray-700 px-3 py-2">
                      <option value="">{!Object.hasOwn(photoChoices, product.sku) && product.photoPath ? "Keep CSV photo" : "No photo selected"}</option>
                      {photos.map((file, index) => <option key={index} value={index}>{file.name}</option>)}
                    </select>
                  </label>}
                  <ProductPhotoPicker file={photoChoices[product.sku]} label={`Photo for ${product.name}`}
                    existingPath={Object.hasOwn(photoChoices, product.sku) ? null : product.photoPath} disabled={busy}
                    onChange={(file) => choosePhoto(product.sku, file)} onRemove={() => choosePhoto(product.sku, null)} />
                </div>)}
              </div>
            </section>}
          </div>
        )}
        {error && review && <p role="alert" className="text-warning text-sm">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" value="preview" disabled={busy || !Object.values(selected).some(Boolean)}
            className="bg-white text-gunmetal rounded-card px-4 py-2 font-semibold disabled:opacity-50">
            {busy ? "Please wait…" : "Preview import"}
          </button>
          {review && !review.issues.length && (
            <button type="submit" value="commit" disabled={busy}
              className="bg-amber text-gunmetal rounded-card px-4 py-2 font-semibold disabled:opacity-50">
              {busy ? "Saving import…" : `Import ${review.products.length} product(s) and ${review.suppliers.length} supplier(s)`}
            </button>
          )}
        </div>
        {progress && <p role="status" className="text-amber text-sm">{progress}</p>}
      </form>
    </details>
  );
}
