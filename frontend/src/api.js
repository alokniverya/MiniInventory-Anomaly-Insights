import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({ baseURL });

// Attach the JWT (if present) to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function login(email, password) {
  // The token endpoint expects form-encoded data (OAuth2 password flow).
  const form = new URLSearchParams();
  form.append("username", email);
  form.append("password", password);
  const { data } = await api.post("/auth/login", form, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return data.access_token;
}

export async function register(email, password) {
  const { data } = await api.post("/auth/register", { email, password });
  return data;
}

export async function listProducts() {
  const { data } = await api.get("/products");
  return data;
}

export async function createProduct(product) {
  const { data } = await api.post("/products", product);
  return data;
}

export async function createMovement(productId, movement) {
  const { data } = await api.post(`/products/${productId}/movements`, movement);
  return data;
}

export async function listMovements(productId, params = {}) {
  const { data } = await api.get(`/products/${productId}/movements`, { params });
  return data;
}

export async function getAnomalies(productId) {
  const { data } = await api.get(`/products/${productId}/anomalies`);
  return data;
}

export default api;
