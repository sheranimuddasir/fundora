# Deploying Fundora on free plans

## Free demo setup

| Part | Service | Cost | Notes |
|---|---|---|---|
| Backend API | Render free web service | $0 | Sleeps after about 15 minutes of inactivity. First request can take 30 to 60 seconds. |
| Frontend | Vercel Hobby or Cloudflare Pages | $0 | Both are free for a demo. Vercel is simpler; Cloudflare has unlimited bandwidth. |
| Database | MongoDB Atlas M0 | $0 | Already used by the project. |
| Media | Cloudinary free tier | $0 | Browser uploads go straight to Cloudinary. |

Total cost: $0.

This is enough for a demo. The only real limitation is that the Render free backend sleeps when nobody uses it. When it wakes up, the finalizer runs again and everything continues normally, so no data is lost.

If you later want an always-on backend with no cold starts, Railway is around $5/month. It is not required for a demo.

Do not deploy the Express API as Vercel or Netlify serverless functions. `backend/services/scheduler.js` uses `setInterval`, so the backend must be a long-running process.

## Files already prepared

- `render.yaml` is a Render Blueprint that creates the backend as a free web service.
- `backend/package.json` lists the runtime dependencies and requires Node 20.19 or newer.
- `backend/package-lock.json` gives reproducible backend installs.
- `backend/.env.example` documents every backend variable.
- `frontend/vercel.json` makes Vercel serve `index.html` for client-side routes.
- `frontend/public/_redirects` does the same on Cloudflare Pages.
- The root `.gitignore` keeps `node_modules`, `dist`, logs and `.env` files out of Git.

## 1. Prepare the repository

The project is not a Git repository yet. Create one at the project root:

```bash
git init
git add .
git commit -m "Prepare Fundora for deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/fundora.git
git push -u origin main
```

Check that `backend/.env` was not committed. It contains real credentials and must stay local.

## 2. Rotate the exposed secrets first

The current `backend/.env` contains live MongoDB, JWT and Cloudinary credentials. Because those values have been used during development and shared in this chat, rotate them before the site is public:

1. Change the MongoDB Atlas database user password.
2. Generate a new `JWT_SECRET` with at least 32 random characters.
3. Roll the Cloudinary API secret in the Cloudinary console.
4. Put the new values only in the hosting dashboards and in your local `.env`.

Changing `JWT_SECRET` logs everyone out, which is expected.

## 3. MongoDB Atlas

1. In Atlas, open **Database Access** and confirm the app user can read and write `crowdfund_db`.
2. Open **Network Access** and allow `0.0.0.0/0`. Render free services use dynamic outbound IPs, so this is the simplest option for a demo.
3. Copy the SRV connection string. If the password contains characters such as `@`, `:`, `/` or `?`, URL-encode them.
4. Keep the existing database if you want the seeded campaigns. No migration is needed.
5. The backend creates the unique pledge index on startup, so no manual index step is required.

## 4. Deploy the backend on Render for free

### Option A: use the included Blueprint

1. Sign in at Render and choose **New > Blueprint**.
2. Connect the GitHub repository.
3. Render reads `render.yaml` and shows the `fundora-api` service on the free plan.
4. Fill in the secret variables when prompted:
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `FRONTEND_URL` (you can put a placeholder for now and update it after the frontend is deployed)
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
5. Apply the Blueprint and wait for the first deploy.

### Option B: create the service manually

1. Choose **New > Web Service** and connect the repository.
2. Set **Root Directory** to `backend`.
3. Choose the **Free** instance type.
4. Build command: `npm ci`.
5. Start command: `npm start`.
6. Health check path: `/api/health`.
7. Add the environment variables below.
8. Choose the region closest to you, for example Singapore or Frankfurt.
9. Create the service and wait for the first deploy.

Both options produce a URL such as `https://fundora-api.onrender.com`. Copy it.

### Backend variables

| Variable | Value |
|---|---|
| `MONGODB_URI` | Your Atlas SRV connection string |
| `DB_NAME` | `crowdfund_db` |
| `JWT_SECRET` | A new random string, at least 32 characters |
| `FRONTEND_URL` | The exact frontend URL, with no trailing slash |
| `FINALIZER_INTERVAL_MINUTES` | `5` |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Your Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API secret |
| `DNS_SERVERS` | Optional. Use `8.8.8.8,1.1.1.1` only if SRV lookup fails |

Do not set `PORT`. Render injects it, and `server.js` already reads `process.env.PORT`.

`FRONTEND_URL` can contain several comma-separated origins, for example a production domain and a preview domain. Do not use `*`.

A healthy start prints `Connected to MongoDB Atlas` and `API running` in the Render logs. Open `https://YOUR-BACKEND.onrender.com/api/health` to confirm. The first request may be slow while the free service wakes up.

## 5. Deploy the frontend on Vercel for free

1. Sign in at Vercel and choose **Add New > Project**.
2. Import the same repository.
3. Set **Root Directory** to `frontend`.
4. Choose the **Vite** framework preset.
5. Keep the build command `npm run build` and the output directory `dist`.
6. Add this environment variable:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://YOUR-BACKEND.onrender.com/api` |

7. Deploy. The included `frontend/vercel.json` handles routes such as `/projects/:id` on refresh.
8. Copy the production frontend URL, for example `https://fundora.vercel.app`.

`VITE_API_URL` is read at build time. If you change it, redeploy the frontend.

## 6. Connect the frontend and backend

1. Go back to Render and open the `fundora-api` service.
2. Set `FRONTEND_URL` to the Vercel URL, with no trailing slash, for example `https://fundora.vercel.app`.
3. Save the variable. Render redeploys automatically; if not, choose **Manual Deploy > Deploy latest commit**.
4. Open the Vercel site and test login, browsing and a pledge.

The first page load may take 30 to 60 seconds if the backend was asleep. That is normal on the free Render plan.

## 7. Cloudflare Pages instead of Vercel

Both are free. Use Cloudflare Pages if you prefer unlimited bandwidth.

1. In Cloudflare, open **Workers & Pages > Create > Pages > Connect to Git**.
2. Select the repository.
3. Set the root directory to `frontend`.
4. Set the build command to `npm run build` and the output directory to `dist`.
5. Add `VITE_API_URL` with the same value used on Vercel.
6. Deploy. `frontend/public/_redirects` sends client-side routes to `index.html`.
7. Set `FRONTEND_URL` on Render to the final Pages URL or custom domain.

## 8. Keep the free backend awake during the demo

Render free web services sleep after about 15 minutes without traffic. The free plan includes 750 instance hours per month, and one service running 24/7 uses about 730 hours, so keeping one backend awake fits inside the free allowance.

For a demo, you can either:

- Open the backend health URL a minute or two before presenting so it wakes up, or
- Create a free monitor at a service such as cron-job.org and ping `https://YOUR-BACKEND.onrender.com/api/health` every 10 minutes during the demo period.

If you do not want a monitor, that is fine. The frontend will simply show the loading state for a moment on the first request, and everything works after the backend wakes.

Because the finalizer timer pauses while the service sleeps, it runs as soon as the service wakes. An admin can also trigger it immediately with `POST /api/admin/finalize`.

## 9. Post-deploy checklist

- Open `https://YOUR-BACKEND.onrender.com/api/health`. It should return `{ "status": "ok" }`.
- Register a new account and log in.
- Refresh a deep link such as `/projects/ID`. It should not return a 404.
- Open the browser console and confirm there are no CORS errors.
- Create a campaign draft, upload an image, and launch it.
- Pledge on another campaign, comment, and save a campaign.
- Open an admin report with the admin account.
- Check the Render logs for finalizer runs after the service wakes.
- Test on a narrow mobile viewport.

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| Browser shows a CORS error | `FRONTEND_URL` must exactly match the frontend origin, with no trailing slash. Render redeploys after saving it. |
| Refresh on a route returns 404 | Confirm `frontend/vercel.json` or `frontend/public/_redirects` was deployed with the current build. |
| API calls go to localhost | `VITE_API_URL` is missing or the frontend was not rebuilt after changing it. |
| First request takes 30 to 60 seconds | The free Render service was asleep. This is expected. Use the ping tip above during a demo. |
| `querySrv ECONNREFUSED` in backend logs | Set `DNS_SERVERS=8.8.8.8,1.1.1.1` in the Render environment. |
| MongoDB connection timeout | Check the Atlas network access list and the database user password. |
| Media upload returns 503 | One or more `CLOUDINARY_*` variables are missing. |
| Users are logged out after a deploy | The `JWT_SECRET` changed, or the tab was closed. The session is intentionally stored in `sessionStorage`. |

## 11. Cost summary

| Service | Monthly cost |
|---|---|
| Render free web service | $0 |
| Vercel Hobby or Cloudflare Pages | $0 |
| MongoDB Atlas M0 | $0 |
| Cloudinary free tier | $0 |
| Optional cron ping service | $0 |

## 12. Optional paid upgrade later

If you later want an always-on backend without cold starts, Railway Hobby is around $5/month. The same repository, `backend` root directory, `npm ci` build command, `npm start` start command and environment variables work there. You can keep Vercel or Cloudflare Pages on the free plan.
