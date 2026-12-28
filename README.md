# ServiceSphere
### AI-Powered Mobile & Computer Repair Service Management Platform

**One Platform. Every Repair. Better Management.**

ServiceSphere is a full-stack web application designed for mobile phone and computer repair businesses. It connects **customers**, **shop owners/administrators**, and **technicians** in one responsive, PWA-enabled platform with built-in AI assistance powered by Scikit-learn and OpenCV.

---

## Key Features

- **Role-Based Authentication (RBAC):** Secure JWT authentication and role-specific views for `customer`, `owner`, and `technician`.
- **Customer & Device Management:** Track device categories (mobile, laptop, desktop, tablet, accessory), brands, models, serial/IMEI, reported issues, conditions, and uploaded photos.
- **10-Stage Repair Workflow:**
  1. `Request Submitted`
  2. `Device Received`
  3. `Under Inspection`
  4. `Diagnosis Completed`
  5. `Estimate Awaiting Approval`
  6. `Repair Approved`
  7. `Repair In Progress`
  8. `Quality Check`
  9. `Ready for Pickup`
  10. `Delivered`
- **Technician Dashboard:** Assigned job queue, inspection/diagnosis recording, spare-parts logging, repair notes, evidence photo uploads, and job completion.
- **Spare-Parts Inventory:** Full CRUD, stock level monitoring, low-stock alerts, automatic deductions when parts are added to repairs, and complete transaction history.
- **Billing & Payments:** Estimates with customer approve/reject workflow, invoice generation (labor + spare parts + tax), payment recording, and printable invoices.
- **AI-Powered Assistance (Human-in-the-Loop):**
  - **Issue Classification:** Scikit-learn TF-IDF + Logistic Regression classifier categorizing reported issues (display, battery, charging, overheating, software, water damage, audio, camera, connectivity, storage/RAM, motherboard/power).
  - **Possible Cause Suggestions & Troubleshooting Steps:** Rule + ML-assisted guidance for technicians.
  - **Image Damage Assistance:** OpenCV-based analysis of uploaded device photos to detect cracks, edge anomalies, dark/dead spots, discoloration, and image quality warnings—producing an annotated preview image.
  - **Business Insights:** Analyzes historical repair tickets and spare-parts usage to surface recurring issues, top consumed parts, turnaround metrics, and restock recommendations.
- **Notifications:** Automated in-app alerts on request receipt, technician assignment, diagnosis completion, estimate readiness, repair completion, and pickup readiness.
- **Reports & Analytics:** Interactive charts covering revenue, repair statuses, device categories, technician workload, spare-parts consumption, and common issues.
- **Responsive PWA:** Works cleanly on mobile phones, tablets, and laptops with a web app manifest and service worker.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js (Vite), Tailwind CSS, Recharts, Lucide React |
| Backend | Python, Flask, SQLAlchemy, Flask-CORS, PyJWT |
| Database | SQLite (default dev) / PostgreSQL (via `DATABASE_URL`) |
| AI / ML | Python, Scikit-learn, NumPy |
| Image Processing | OpenCV (`opencv-python-headless`), Pillow |
| Mobile / Offline | Responsive Web App + PWA (manifest + service worker) |

---

## Quick Start

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python run.py
```

The backend runs on `http://localhost:5000`. On first startup it automatically creates the SQLite database (`servicesphere.db`), creates upload folders, and seeds realistic demo data.

### 2. Frontend Setup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies `/api` and `/uploads` requests to `http://localhost:5000`.

---

## Demo Accounts

All seeded accounts share the password `Password123!`:

| Role | Email | Password |
|---|---|---|
| Shop Owner / Admin | `owner@servicesphere.local` | `Password123!` |
| Technician (Mobile) | `alex.tech@servicesphere.local` | `Password123!` |
| Technician (Computers) | `priya.tech@servicesphere.local` | `Password123!` |
| Customer | `maya.customer@servicesphere.local` | `Password123!` |
| Customer | `rohan.customer@servicesphere.local` | `Password123!` |

You can also register new customer accounts directly from the login screen.

---

## Switching to PostgreSQL in Production

Set `DATABASE_URL` in `backend/.env` (or your hosting environment):

```env
DATABASE_URL=postgresql://user:password@host:5432/servicesphere
SECRET_KEY=replace-with-a-long-random-secret
JWT_SECRET_KEY=replace-with-another-long-random-secret
```

---

## Project Structure

```text
ServiceSphere/
├── backend/
│   ├── config.py
│   ├── requirements.txt
│   ├── run.py
│   └── app/
│       ├── __init__.py
│       ├── ai_engine.py
│       ├── auth.py
│       ├── extensions.py
│       ├── models.py
│       ├── seed.py
│       ├── utils.py
│       └── routes/
│           ├── ai_routes.py
│           ├── analytics_routes.py
│           ├── auth_routes.py
│           ├── billing_routes.py
│           ├── device_routes.py
│           ├── inventory_routes.py
│           ├── notification_routes.py
│           └── ticket_routes.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    ├── public/
    │   ├── icon.svg
    │   ├── manifest.json
    │   └── sw.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── components/
        ├── context/
        ├── lib/
        └── pages/
```

---

## Future Enhancements

- Multi-shop and multi-branch support
- Online payment gateway integration (Razorpay / Stripe)
- WhatsApp & SMS notification providers
- Deep-learning object detection model for fine-grained damage segmentation
- Predictive spare-parts demand forecasting
- Customer feedback, ratings, and warranty claims
