# DonorHub — Smart Blood Donation & Availability Network

> **Connecting Donors. Saving Lives.**  
> A full-stack, production-grade blood donation and inventory management platform built with React, Vite, Tailwind CSS, Express, Drizzle ORM, Cloud SQL PostgreSQL, and Firebase Authentication.

---

## 🌟 Key Features & Architecture

### 1. **Role-Based Portals & Strict Security**
* **Blood Donors**: Register with exact blood group, availability toggle, phone contact consent sharing, and nearest emergency request alerts.
* **Requesters & Hospitals**: Search exact blood groups for the nearest 10 eligible donors, call consenting donors directly via device dialer, and publish emergency requests.
* **Licensed Blood Banks**: Submit operating licenses for verification, maintain component-level inventory batches with automatic expiry filtering, and review incoming regional requests.
* **Custom Admin Console**: Super-administrator portal with complete user management, blood bank verification approvals, inventory monitoring, demand & supply analytics, AI-assisted forecasting, audit logging, and platform settings.

### 2. **Visual & Design Aesthetic**
* **Theme**: Off White (`#F5F2ED`), Crimson Red (`#8B0D1A`), and Deep Black (`#0B0B0B`).
* **Typography**: Special Elite display headings paired with Public Sans body typography.
* **Ambient Silk Background**: Translucent flowing crimson organza/silk veils framing the canvas edges with soft gold hairlines and subtle motion drift.
* **Page Transitions**: Smooth full-screen handshake and crimson-heart-tube SVG transition curtain on page navigation and initial load.

### 3. **Smart Location & Geolocation**
* Automatic browser geolocation detection on startup with OpenStreetMap reverse geocoding fallback.
* Interactive Leaflet maps displaying donor approximate zones (~500m radius privacy circles) and verified blood bank pins.

---

## 🛠️ Technology Stack

* **Frontend**: React 18, TypeScript, Tailwind CSS v4, Motion (Framer Motion), Lucide React, Leaflet Maps, Chart.js.
* **Backend**: Node.js, Express, TypeScript.
* **Database & ORM**: PostgreSQL via Cloud SQL, Drizzle ORM.
* **Authentication**: Firebase Auth (Google & Credential-based) with secure session token proxy middleware.

---

## 🚀 Getting Started & Local Development

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Run Development Server**:
   ```bash
   npm run dev
   ```

3. **Build for Production**:
   ```bash
   npm run build
   ```

---

## 🤖 Comprehensive Engineering & Architecture Reference

See [AGENTS.md](./AGENTS.md) for the complete 24-section engineering guide covering project overview, technology stack, user roles, mandatory location system, donor matching, blood inventory, emergency requests, admin governance, and acceptance criteria.
