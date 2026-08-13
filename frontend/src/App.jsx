import { useEffect, useState } from "react";
import { listProducts } from "./api";
import Login from "./components/Login";
import ProductForm from "./components/ProductForm";
import MovementForm from "./components/MovementForm";
import MovementHistory from "./components/MovementHistory";

export default function App() {
  const [authed, setAuthed] = useState(Boolean(localStorage.getItem("token")));
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  async function loadProducts() {
    const list = await listProducts();
    setProducts(list);
    if (list.length && !selectedId) setSelectedId(list[0].id);
  }

  useEffect(() => {
    if (authed) loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  function logout() {
    localStorage.removeItem("token");
    setAuthed(false);
    setProducts([]);
    setSelectedId(null);
  }

  if (!authed) {
    return <Login onLoggedIn={() => setAuthed(true)} />;
  }

  return (
    <div className="container">
      <div className="header">
        <h1>MiniInventory &amp; Anomaly Insights</h1>
        <button className="secondary" onClick={logout}>
          Log out
        </button>
      </div>

      <div className="grid">
        <ProductForm onCreated={loadProducts} />
        <div className="card">
          <h2>Select product</h2>
          <label>Product</label>
          <select
            value={selectedId || ""}
            onChange={(e) => setSelectedId(Number(e.target.value))}
          >
            <option value="" disabled>
              -- choose --
            </option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
          {selectedId && (
            <MovementForm
              productId={selectedId}
              onCreated={() => setRefreshKey((k) => k + 1)}
            />
          )}
        </div>
      </div>

      <MovementHistory productId={selectedId} refreshKey={refreshKey} />
    </div>
  );
}
