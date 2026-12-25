# LinguistAI Hub Pro

LinguistAI Hub Pro is a React + Vite frontend backed by FastAPI. It provides translation, browser-based voice dictation, text analysis, analytics, and account settings. The original Streamlit interface remains in `ui.py` as a legacy option; the React application is the primary frontend.

## Features

- Dashboard and analytics backed by FastAPI health, statistics, and logs.
- Translation and contextual NLP analysis through the configured Groq model.
- Voice dictation using the browser's Web Speech API. Availability depends on browser support and microphone permissions.
- Multi-user registration and login with Argon2id password hashes and HttpOnly session cookies.
- Username or email sign-in, optional remembered sessions, and protected workspace pages.
- Public, responsive welcome page at `/`, plus protected client-side routes for Dashboard, Translation, Voice Assistant, NLP Analysis, Analytics, Settings, Login, Registration, and the password-recovery interface.

## Requirements

- Python 3.10 or later
- Node.js 20.19+ or 22.12+
- npm
- A Groq API key for AI translation and analysis

## Local installation

From the repository root, create a Python environment, install backend dependencies, and copy the environment template:

**Windows PowerShell**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` and replace the `replace_me` values for `GROQ_API_KEY`, `API_AUTH_SECRET`, and `SESSION_SECRET`. The API and session secrets must be distinct random values of at least 32 characters. `APP_USERNAME` and `APP_PASSWORD` are optional and used only by the legacy Streamlit interface; the React application creates accounts in SQLite. For example, generate a secret with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

For local HTTP development, keep the example's `SESSION_COOKIE_SECURE=false`. Set it to `true` whenever the frontend is served over HTTPS. `FRONTEND_ORIGINS` must contain the exact origin in your browser address bar; the local example allows both `http://localhost:5173` and `http://127.0.0.1:5173`. Vite is pinned to port `5173` and exits with an error if that port is occupied instead of silently choosing another origin.

Run the backend from the repository root:

```bash
python -m uvicorn main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

In a second terminal, install frontend dependencies and start Vite:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` to view the public welcome page. Use **Get started** to create an account at `/register`, then sign in at `/login` with its username or email and password. Successful login opens the protected `/dashboard` workspace. Passwords must be at least 12 characters. Vite proxies `/api` requests to `http://127.0.0.1:8000` by default. To use a different backend address in development, set `API_PROXY_TARGET` in the frontend process environment before running `npm run dev`.

The backend adds the `users` table and user/session/log ownership columns to the configured SQLite database using additive migrations. Existing database files and records are retained. The legacy `ui.py` Streamlit interface remains available separately and continues to use the optional `APP_USERNAME` and `APP_PASSWORD` settings.

Useful checks from `frontend/`:

```bash
npm run lint
npm run build
```

The optional legacy Streamlit UI is `ui.py`. It requires the same server-side credentials and API secret to be available in its process environment.

## Configuration

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Backend-only Groq credential. Required for AI operations; never put it in a `VITE_*` variable. |
| `GROQ_MODEL` | Groq model name; defaults to `llama-3.3-70b-versatile`. |
| `API_AUTH_SECRET` | Random backend secret of at least 32 characters for direct `/v1/...` API requests. |
| `APP_USERNAME` | Optional legacy Streamlit account name; not used by React account authentication. |
| `APP_PASSWORD` | Optional legacy Streamlit password; not used by React account authentication. |
| `SESSION_SECRET` | Distinct random backend secret of at least 32 characters for signing sessions. |
| `SESSION_TTL_SECONDS` | Non-remembered session lifetime in seconds; defaults to `43200` and must be at least `60`. |
| `REMEMBER_SESSION_TTL_SECONDS` | Remembered session lifetime; defaults to `2592000` seconds (30 days). |
| `SESSION_COOKIE_SECURE` | Set to `false` only for local HTTP development; use `true` in production. |
| `SESSION_COOKIE_SAMESITE` | Session cookie policy; defaults to `lax`. Cross-site cookies require `none` and `SESSION_COOKIE_SECURE=true`. |
| `FRONTEND_ORIGINS` | Comma-separated exact browser origins (scheme, host, and optional port); wildcard origins are rejected. |
| `DATABASE_FILE` | SQLite database path. Use persistent storage in production. |
| `API_PROXY_TARGET` | Optional Vite development proxy target; not a frontend secret. |
| `VITE_API_BASE_URL` | Optional frontend build-time API origin. The app appends `/api`; do not include that path or any secret. |

## API routes

The React application uses the session-authenticated `/api` bridge:

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Validate and create an account; returns public user fields only. |
| `POST` | `/api/auth/login` | Sign in and set the HttpOnly session cookie. |
| `POST` | `/api/auth/logout` | Revoke the current session. |
| `GET` | `/api/auth/me` | Read the current session. |
| `GET` | `/api/health` | Frontend health check. |
| `POST` | `/api/v1/process/translate` | Translate text. |
| `POST` | `/api/v1/process/analyze` | Analyze text. |
| `GET` | `/api/v1/system/stats` | Read system statistics. |
| `GET` | `/api/v1/system/logs?limit=15` | Read recent request logs. |

The original API remains available for server-to-server clients:

- `GET /health`
- `POST /v1/process/translate`
- `POST /v1/process/analyze`
- `GET /v1/system/stats`
- `GET /v1/system/logs?limit=25`

Direct `/v1/...` routes require the `x-api-key` header with `API_AUTH_SECRET`. Keep this secret on trusted server-side clients; never embed it in the React bundle.

The React forgot-password page is provided, but email delivery and password-reset tokens are not configured. It clearly directs users to contact the workspace administrator instead of pretending to send a reset email.

## Render deployment

The repository includes [`render.yaml`](./render.yaml), which defines a FastAPI web service and a separate static Vite site. In Render, create a Blueprint from the repository and review the service names and settings before applying it.

The Blueprint:

- Builds the backend on Render's **Free** plan (`plan: free`) with `pip install -r requirements.txt` and starts Uvicorn on Render's `$PORT`.
- Builds the frontend as a **Free** static site with `npm ci && npm run build`, then publishes `frontend/dist`.
- Rewrites frontend routes to `index.html` so client-side routes work on refresh.
- Sets the frontend API origin and the corresponding exact CORS origin.
- Prompts for the Groq key; generates distinct API and session secrets. Users create their own accounts through the registration page.
- Uses `DATABASE_FILE=nexus_storage.db` on Render's ephemeral free-tier filesystem (no paid persistent disk).

Because Render's free web service does not include a persistent disk, the SQLite database resets whenever the service spins down after inactivity, restarts, or redeploys. For permanent free storage without a credit card, connect a free external database (such as Turso/libSQL, Supabase Postgres, or Neon Postgres). If you change either service name or use custom domains, update `VITE_API_BASE_URL` and `FRONTEND_ORIGINS` to match. The default Render Blueprint uses `SameSite=None` with secure cookies for its separate frontend and API hosts. For custom domains on the same site, `SameSite=Lax` is preferable; if a browser blocks cross-site cookies, use same-site custom domains.

After deployment, check the API service's `/health` endpoint and open the static site URL. A configured Groq credential is required for successful translation and analysis.

## Security notes

- Do not commit `.env`, production credentials, or database files.
- Keep Groq, API, and session secrets in backend environment settings only.
- Passwords are stored as Argon2id hashes; API responses never include password hashes.
- Session-backed dashboard statistics and logs are scoped to the logged-in user.
- Use a unique `API_AUTH_SECRET` and a different `SESSION_SECRET`; rotate either if exposed.
- Set `FRONTEND_ORIGINS` to exact trusted origins only. Do not use `*`.
- Use HTTPS and `SESSION_COOKIE_SECURE=true` in production.
- Browser speech recognition requires a supported browser and microphone permission; it is not available in every browser.
