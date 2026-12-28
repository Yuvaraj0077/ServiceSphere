# Deploying ServiceSphere (Permanent 24/7 Public Link)

This guide deploys:
- **Backend (Flask + Scikit-learn + OpenCV + PostgreSQL)** → **Render**
- **Frontend (React + Vite + Tailwind + PWA)** → **Vercel**

Both have free tiers and work together seamlessly using the included config files (`render.yaml`, `backend/Procfile`, `frontend/vercel.json`).

---

## Step 1: Push Project to GitHub

Open PowerShell in `C:\Users\itsyu\.gemini\antigravity\scratch\ServiceSphere`:

```powershell
git init
git add .
git commit -m "Initial ServiceSphere full-stack app"
```

Create a new repository on [GitHub](https://github.com/new) (e.g., `ServiceSphere`), then run the commands GitHub shows you:

```powershell
git remote add origin https://github.com/<your-username>/ServiceSphere.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy Backend + PostgreSQL on Render

1. Go to [render.com](https://render.com) and sign in with GitHub.
2. Click **New +** → **Blueprint**.
3. Select your `ServiceSphere` repository.
4. Render detects [render.yaml](render.yaml) automatically and sets up:
   - `servicesphere-db` (PostgreSQL database)
   - `servicesphere-api` (Flask API running with Gunicorn)
   - Auto-generated `SECRET_KEY` and `JWT_SECRET_KEY`
5. Click **Apply** and wait 3–5 minutes for the build and startup to finish.
6. Copy your backend URL, e.g.:
   ```text
   https://servicesphere-api.onrender.com
   ```
7. Verify it works by opening `https://servicesphere-api.onrender.com/api/health` — it should return:
   ```json
   {"service": "ServiceSphere API", "status": "ok"}
   ```

> **Note:** Render's free web service spins down after 15 minutes of inactivity, so the first request after idle may take ~30–50 seconds to wake up. Also, uploaded files in `uploads/` are ephemeral on Render's free tier (for permanent photo storage in production, connect AWS S3 or Cloudinary).

---

## Step 3: Deploy Frontend on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New…** → **Project**, and import your `ServiceSphere` repository.
3. Configure these settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(important!)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add:
   - **Name:** `VITE_API_BASE`
   - **Value:** `https://servicesphere-api.onrender.com/api` *(replace with your real Render URL + `/api`)*
5. Click **Deploy**.
6. Copy your live Vercel URL, e.g.:
   ```text
   https://service-sphere.vercel.app
   ```

[frontend/vercel.json](frontend/vercel.json) handles SPA routing so refreshing pages like `/tickets/1` or `/analytics` works cleanly.

---

## Step 4: Allow Your Vercel URL in Render CORS

1. Go back to your **Render Dashboard** → `servicesphere-api` → **Environment**.
2. Update `CORS_ORIGINS` to your exact Vercel URL (no trailing slash needed, though handled automatically):
   ```text
   https://service-sphere.vercel.app
   ```
   *(You can also list multiple origins separated by commas, e.g. `https://service-sphere.vercel.app,http://localhost:5173`.)*
3. Click **Save Changes** — Render automatically restarts the API with the new setting.

---

## Step 5: Test Your Live Public Link!

Open your Vercel URL (`https://service-sphere.vercel.app`) on your phone or laptop and share it with anyone.

Demo logins (password: `Password123!`):
- **Owner:** `owner@servicesphere.local`
- **Technician:** `alex.tech@servicesphere.local`
- **Customer:** `maya.customer@servicesphere.local`

> Before using ServiceSphere with real customer data, change the demo account passwords (or set `SEED_DEMO_DATA=false` on Render and create real accounts).

---

## Production Scaling Tip

On paid Render plans with more than 512 MB RAM, increase Gunicorn workers in `render.yaml` / `backend/Procfile` (for example, `--workers 2 --threads 4`).
