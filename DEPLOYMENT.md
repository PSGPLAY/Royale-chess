# Publishing Royal Chess

## Render

Create a Python Web Service with **Root Directory** left empty so theme manifests
are available to the backend.

* Build command `bash backend/render-build.sh`
* Start command `bash backend/render-start.sh`
* Health check path `/health/`
* Set `DATABASE_URL` to your Neon PostgreSQL connection URL from the Neon
  console, including `sslmode=require`. Keep it in Render's environment settings.
* Set `DJANGO_SECRET_KEY` to a unique random secret. Generate one locally with
  `python -c "import secrets; print(secrets.token_urlsafe(64))"`.
* Set `DJANGO_DEBUG=0` and `CORS_ALLOW_ALL_ORIGINS=0`.
* Set `CORS_EXTRA_ORIGINS` to any additional HTTPS frontend origins, for example
  `https://your-project.vercel.app`. Separate multiple origins with commas.
* For a custom backend domain, add its hostname to `DJANGO_ALLOWED_HOSTS`.

Use a Neon branch dedicated to production. Render's free web services can spin
down on idle, and Neon compute may also need to wake up on the first connection.
Keep the secret and database URL in Render's environment settings.

The build collects static files and the start script applies migrations before
starting Daphne. It also synchronizes theme metadata. See [theme setup](frontend/THEMES.md).
The health endpoint checks database connectivity.

## Vercel

Import the repository with root directory `frontend` and select Vite. Use
`npm run build` and output directory `dist`. Set `VITE_API_URL` to the Render
HTTPS origin, such as `https://your-service.onrender.com`. The WebSocket URL is
derived from it. If needed, set `VITE_WS_URL` to the corresponding `wss://` origin.
Redeploy after changing these variables. Add your final Vercel origin to Render's
`CORS_EXTRA_ORIGINS` and redeploy the backend too. The main Royal Chess Vercel
origin is already allowed.

## Launch checks

Open `https://your-service.onrender.com/health/` and confirm `{"status":"ok"}`.
Then test registration, login, matchmaking between two browsers, moves, chat,
and reconnect behavior on the deployed frontend.

The current in-memory Channels layer supports one backend process. Keep one
Render instance until a shared channel layer such as Redis is configured.
Multiple instances need shared messaging for cross-instance games. Basic
per-process throttling covers login, registration and matchmaking. Add shared
rate limiting and monitor database usage before opening to substantial traffic.
