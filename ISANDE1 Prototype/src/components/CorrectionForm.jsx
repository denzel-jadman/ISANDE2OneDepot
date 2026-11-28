import { useState } from "react";

export default function CorrectionForm({ label, conditions, onConfirm, disabled = false }) {
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy || disabled || !reason.trim() || !confirmed) return;
    setBusy(true); setError("");
    try { await onConfirm({ reason: reason.trim(), confirmed: true }); }
    catch (err) { setError(err.response?.data?.error ?? err.message ?? "Could not confirm the correction. Try the same entry again."); }
    finally { setBusy(false); }
  }
  return <details className="mt-3 rounded-card border border-gray-600 p-3">
    <summary className="cursor-pointer py-1 font-semibold text-amber">{label}</summary>
    <form onSubmit={submit} className="mt-3 space-y-3">
      <p className="text-sm text-gray-300">The original entry stays in history with the correction reason. Enter a corrected transaction separately if needed.</p>
      <fieldset disabled={busy || disabled} className="space-y-3">
        <label className="block font-semibold">Correction reason<input required maxLength={900} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-11 w-full rounded-card border border-gray-600 bg-panel px-3" /></label>
        <label className="flex gap-3"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" /><span>{conditions}</span></label>
        <button type="submit" disabled={!confirmed || !reason.trim()} className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">{busy ? "Saving correction…" : "Confirm void entry"}</button>
      </fieldset>
      {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    </form>
  </details>;
}
