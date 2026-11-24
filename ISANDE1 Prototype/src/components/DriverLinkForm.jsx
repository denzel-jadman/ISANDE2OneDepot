import { useEffect, useState } from "react";
import { inventoryApi } from "../inventoryApi.js";

export default function DriverLinkForm({ order, disabled, onSaving, onSaved }) {
  const [link, setLink] = useState(order.driverLink ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { setLink(order.driverLink ?? ""); }, [order.driverLink]);

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    setError("");
    setMessage("");
    const input = event.currentTarget.elements.namedItem("driverLink");
    let url;
    try {
      url = new URL(link.trim());
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    } catch {
      setError("Paste the full driver tracking link beginning with https://.");
      input.focus();
      return;
    }
    onSaving(true);
    try {
      const { data } = await inventoryApi.patch(`/customer-requests/${order.id}/driver-link`, {
        driverLink: url.href, previousDriverLink: order.driverLink ?? null,
      });
      onSaved(data);
      setMessage("Driver link shared. The customer can open it from their order status page.");
    } catch (err) {
      setError(err.response?.data?.error ?? "Could not confirm the link was shared. Try again with the same link.");
    } finally {
      onSaving(false);
    }
  }

  return <form noValidate onSubmit={submit} className="space-y-2 rounded-card border border-gray-700 p-3">
    <label htmlFor={`driver-link-${order.id}`} className="block font-semibold">Maxim driver tracking link</label>
    <p className="text-sm text-gray-300">Once the rider is on the way, paste the sharing link from Maxim.</p>
    <input id={`driver-link-${order.id}`} name="driverLink" type="url" maxLength={2048}
      value={link} disabled={disabled} onChange={(event) => { setLink(event.target.value); setError(""); setMessage(""); }}
      aria-invalid={Boolean(error)} aria-describedby={error ? `driver-error-${order.id}` : undefined}
      className="min-h-11 w-full rounded-card border border-gray-700 bg-gunmetal px-3" placeholder="https://…" />
    {error && <p id={`driver-error-${order.id}`} role="alert" className="text-sm text-[#F6A59F]">{error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    <button type="submit" disabled={disabled} className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
      {order.driverLink ? "Update driver link" : "Share driver link"}
    </button>
  </form>;
}
