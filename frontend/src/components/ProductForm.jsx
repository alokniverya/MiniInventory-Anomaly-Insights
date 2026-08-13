import { useState } from "react";
import { createProduct } from "../api";

const empty = { name: "", sku: "", category: "", unit_price: "" };

export default function ProductForm({ onCreated }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const created = await createProduct({
        ...form,
        unit_price: parseFloat(form.unit_price),
      });
      setForm(empty);
      onCreated?.(created);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create product");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>Add product</h2>
      <form onSubmit={handleSubmit}>
        <label>Name</label>
        <input value={form.name} onChange={(e) => update("name", e.target.value)} required />
        <label>SKU</label>
        <input value={form.sku} onChange={(e) => update("sku", e.target.value)} required />
        <label>Category</label>
        <input
          value={form.category}
          onChange={(e) => update("category", e.target.value)}
          required
        />
        <label>Unit price</label>
        <input
          type="number"
          step="0.01"
          min="0"
          value={form.unit_price}
          onChange={(e) => update("unit_price", e.target.value)}
          required
        />
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Create product"}
        </button>
      </form>
    </div>
  );
}
