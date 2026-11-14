# API Sentinel frontend

React + Vite client for the API Sentinel backend.

## Scripts

```powershell
npm install
npm run dev
npm run lint
npm run build
npm run preview
```

## API URL

The client defaults to `http://localhost:8080/api/v1`. To point it at another
backend, create `.env.local`:

```text
VITE_API_BASE_URL=https://api.example.com/api/v1
```

If the API origin differs from the frontend origin, add the frontend origin to
the backend's `CORS_ALLOWED_ORIGINS` setting.

## Structure

- `src/App.jsx` - authenticated shell: sidebar, breadcrumb top bar, and routing
- `src/pages/` - auth, dashboard, endpoint registry, endpoint detail, analytics,
  and incidents
- `src/api/api.js` - Axios client, token handling, and error helpers
- `src/components/` - sidebar, metric cards, chart, uptime heatmap, icons, and
  status pill
- `src/utils/format.js` - date, duration, and interval formatting
- `src/utils/stats.js` - percentiles, windowing, and chart-series shaping
- `src/utils/auth.js` - reads the JWT subject for display only
