import { useState } from "react";
import { createMovement } from "../api";

export default function MovementForm({ productId, onCreated }) {
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await createMovement(productId, {
        quantity_change: parseInt(quantity, 10),
        reason: reason || null,
        // datetime-local has no timezone; send ISO so the backend stores it as given.
        occurred_at: occurredAt ? new Date(occurredAt).toISOString() : null,
      });
      setQuantity("");
      setReason("");
      setOccurredAt("");
      onCreated?.();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not log movement");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>Log movement</h2>
      <form onSubmit={handleSubmit}>
        <label>Quantity change (negative = stock out)</label>
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
        />
        <label>Reason (optional)</label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="sale, restock, return, correction..." />
        <label>When (optional, defaults to now)</label>
        <input
          type="datetime-local"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
        />
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Log movement"}
        </button>
      </form>
    </div>
  );
}
