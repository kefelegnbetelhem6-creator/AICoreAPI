# LinguistAI frontend

This directory contains the React + Vite client. For complete installation, backend configuration, API, and deployment instructions, see the [project README](../README.md).

From this directory:

```bash
npm ci
npm run dev
```

The development server proxies `/api` to `http://127.0.0.1:8000`. Set `API_PROXY_TARGET` in the frontend process environment to use a different backend. Run `npm run lint` and `npm run build` to validate the client.

For a production build, set `VITE_API_BASE_URL` to the backend origin (without an `/api` suffix) before building. This value is public and must never contain a private key.
