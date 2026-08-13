# MiniInventory & Anomaly Insights

A small full-stack tool that lets an operations team register products, log
stock movements over time, view a product's movement history, and automatically
flag movements that look statistically unusual for that product.

- **Backend:** FastAPI + SQLAlchemy 2.0 + Alembic, SQLite, JWT auth
- **Frontend:** React (Vite) + Recharts

---

## Project structure

```
backend/
  app/
    main.py          # FastAPI app + CORS + routers
    config.py        # env-driven settings
    database.py      # engine, session, Base, get_db dependency
    models.py        # User, Product, Movement (normalized schema)
    schemas.py       # Pydantic request/response models
    auth.py          # password hashing + JWT create/verify
    anomaly.py       # rolling z-score outlier detection
    routers/
      auth.py        # /auth/register, /auth/login
      products.py    # products, movements, anomalies endpoints
  alembic/           # migration environment + versions/
  requirements.txt
frontend/
  src/
    api.js           # axios client + auth token interceptor
    App.jsx          # top-level layout & state
    components/      # Login, ProductForm, MovementForm, MovementHistory
```

## Data model

Three related tables (normalized, foreign-keyed):

- **users** — `id`, `email` (unique), `hashed_password`
- **products** — `id`, `name`, `sku` (unique), `category`, `unit_price`
- **movements** — `id`, `product_id` → products, `quantity_change`, `reason`,
  `occurred_at`

`products 1 ── many movements` (cascade delete). Movements are indexed on
`product_id` and `occurred_at` for fast history/date-range queries.

---

## Prerequisites

- **Python 3.11+**
- **Node.js 18+** (for the frontend)

> Install Node.js from https://nodejs.org (LTS).
> The backend works without it; you only need Node to
> run the React UI.

---

## Backend — setup & run

From the `backend/` folder:

```powershell
# 1. Create and activate a virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # macOS/Linux: source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Create the database via migrations
alembic upgrade head

# 4. Run the API
uvicorn app.main:app --reload
```

The API is now at **http://localhost:8000**, with interactive docs at
**http://localhost:8000/docs**.

> The app runs on sensible defaults with no configuration. For production,
> copy `.env.example` to `.env` and set a real `SECRET_KEY` (see the file for
> all available settings).

### Auth flow

1. `POST /auth/register` with `{ "email", "password" }` to create a user.
2. `POST /auth/login` (form-encoded `username` + `password`) returns a JWT.
3. Send `Authorization: Bearer <token>` on write endpoints.

### Endpoints

| Method | Path                              | Auth        | Description                              |
| ------ | --------------------------------- | ----------- | ---------------------------------------- |
| POST   | `/auth/register`                  | public      | Create a user                            |
| POST   | `/auth/login`                     | public      | Obtain a JWT                             |
| POST   | `/products`                       | **required**| Create a product                         |
| GET    | `/products`                       | public      | List products                            |
| POST   | `/products/{id}/movements`        | **required**| Log a stock movement                     |
| GET    | `/products/{id}/movements`        | public      | List movements (paginated, date filters) |
| GET    | `/products/{id}/anomalies`        | public      | Statistical outliers (read-only)         |

`GET /products/{id}/movements` supports `start`, `end` (ISO datetimes),
`limit`, and `offset`. `GET /products/{id}/anomalies` supports optional
`window`, `min_periods`, and `threshold` query params.

---

## Frontend — setup & run

From the `frontend/` folder:

```powershell
npm install
npm run dev
```

> The frontend defaults to `http://localhost:8000` for the API. To point it
> elsewhere, copy `.env.example` to `.env` and set `VITE_API_URL`.

Open **http://localhost:5173**. Register or log in, add a product, log
movements, and watch the history chart — anomalous movements are marked in red
on the chart and flagged in the table.

---
## Features

- JWT-based user authentication
- Product registration with unique SKU
- Stock movement logging
- Product-specific movement history
- Date-range and pagination support
- Rolling z-score anomaly detection
- Configurable anomaly detection parameters
- Movement history visualization with Recharts
- REST API with interactive Swagger documentation

## Anomaly detection: approach & limitations

**Approach — rolling z-score.** For each movement (in chronological order) we
compute the mean and standard deviation of the *previous* `window` movements
(default 20, minimum 5 to score). A movement is flagged when its
`quantity_change` is at least `threshold` standard deviations from that trailing
baseline (default 3σ). Using only past movements mirrors how real-time alerting
would work, and a trailing window lets the definition of "normal" drift with the
product instead of being judged against its entire lifetime at once.

I chose this over a global z-score (too rigid for products whose baseline
shifts) and over heavier options like Isolation Forest (overkill for a single
1-D series with little history, and far harder to explain to an ops team).

**Limitations:**

- **Cold start:** the first few movements can't be scored (no baseline yet).
- **Normality assumption:** the z-score assumes a roughly single-peaked
  distribution within the window. A genuinely bimodal pattern (frequent small
  sales plus regular large restocks) can produce false positives.
- **Zero variance:** if a window's values are all identical, detection is
  disabled for that window by design (avoids divide-by-zero and noise flags).
- **Parameter sensitivity:** window size and threshold are tunable knobs, not
  universal constants; they're exposed as query params so behavior can be tuned
  per product rather than hard-coded.
- **1-D only:** it looks at quantity magnitude, not context (e.g. it doesn't
  know a spike coincided with a promotion). That context would need extra
  signals.

A natural next step would be a robust variant (median / MAD instead of
mean / std) to reduce the influence of the very outliers we're hunting for.
