import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ComposedChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { getAnomalies, listMovements } from "../api";

function formatDate(iso) {
  return new Date(iso).toLocaleString();
}

export default function MovementHistory({ productId, refreshKey }) {
  const [movements, setMovements] = useState([]);
  const [anomalyIds, setAnomalyIds] = useState(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const [page, anomalies] = await Promise.all([
          listMovements(productId, { limit: 500 }),
          getAnomalies(productId),
        ]);
        if (!active) return;
        // API returns newest first; chart reads oldest -> newest.
        setMovements([...page.items].reverse());
        setAnomalyIds(new Set(anomalies.map((a) => a.id)));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [productId, refreshKey]);

  if (!productId) return null;

  const chartData = movements.map((m) => ({
    id: m.id,
    time: formatDate(m.occurred_at),
    quantity_change: m.quantity_change,
    anomalyValue: anomalyIds.has(m.id) ? m.quantity_change : null,
  }));

  return (
    <div className="card">
      <h2>Movement history {loading && <span className="muted">(loading...)</span>}</h2>
      {movements.length === 0 ? (
        <p className="muted">No movements yet.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" hide />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155" }}
                labelStyle={{ color: "#e2e8f0" }}
              />
              <Line
                type="monotone"
                dataKey="quantity_change"
                stroke="#38bdf8"
                dot={{ r: 3 }}
                name="Quantity change"
              />
              {/* Anomalies overlaid as red markers. */}
              <Scatter
                dataKey="anomalyValue"
                fill="#f87171"
                name="Anomaly"
                shape="circle"
              />
              <ZAxis range={[80, 80]} />
            </ComposedChart>
          </ResponsiveContainer>

          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Change</th>
                <th>Reason</th>
                <th>Flag</th>
              </tr>
            </thead>
            <tbody>
              {[...movements].reverse().map((m) => {
                const isAnomaly = anomalyIds.has(m.id);
                return (
                  <tr key={m.id} className={isAnomaly ? "anomaly" : ""}>
                    <td>{formatDate(m.occurred_at)}</td>
                    <td>{m.quantity_change}</td>
                    <td>{m.reason || "-"}</td>
                    <td>{isAnomaly ? <span className="badge">anomaly</span> : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
