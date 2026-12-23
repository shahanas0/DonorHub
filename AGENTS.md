# DonorHub – AGENTS.md (Engineering Reference & Specification)

# 1. Project Overview

**Project Name:** DonorHub  
**Project Title:** Smart Blood Donation & Availability Network  
**Tagline:** Connecting Donors. Saving Lives.

DonorHub is a location-based blood donation and availability platform that connects blood donors, people or organizations requesting blood, and licensed blood banks.

Requesters can search for a specific blood group and discover the nearest 10 eligible registered donors based on their location. They can contact donors directly through a Call button when the donor has permitted phone contact.

The platform also supports nearby blood bank discovery, reported blood inventory, emergency blood requests, donor responses, notifications, a custom administrator dashboard, analytics, and AI-assisted blood demand forecasting.

## Main Objectives

- Connect blood donors with people who need blood.
- Find nearby donors using geographical location.
- Display the nearest 10 eligible matching donors.
- Allow requesters to contact donors directly via device dialer.
- Discover nearby blood banks and reported inventory batches.
- Manage emergency blood requests and donor responses.
- Provide secure authentication and role-based access control.
- Provide administrators with a completely custom dashboard and audit logs.
- Forecast blood demand using historical request data and analytics.
- Implement automated request expiration at the 42-hour mark.

# 2. Final Technology Stack

## Frontend

- React 19
- TypeScript
- Tailwind CSS v4
- Motion (Framer Motion) for smooth animations & page transitions
- Lucide React icons
- Leaflet.js & OpenStreetMap
- Chart.js for analytics dashboards

## Backend

- Node.js
- Express.js
- TypeScript
- REST API architecture with authentication middleware

## Database & ORM

- PostgreSQL (Cloud SQL)
- Drizzle ORM

## Maps and Location

- OpenStreetMap
- Leaflet.js
- Browser Geolocation API
- Nominatim Reverse Geocoding API
- Haversine distance calculation formula

## AI and Machine Learning

- Historical request trend analysis
- Synthetic baseline demand forecasting engine

## Development Tools

- Vite
- Git & GitHub
- TypeScript compiler & linter (`tsc`)

**Important architecture decisions:**

- Use a single-page React application architecture communicating with an Express REST API backend.
- Use Tailwind CSS v4 for utility-first responsive styling and the Off White (`#F5F2ED`) / Crimson Red (`#8B0D1A`) design system.
- Use Drizzle ORM for type-safe database queries against PostgreSQL.
- Secure all sensitive backend endpoints with Firebase Auth token verification and role-based middleware.

# 3. Application Architecture

DonorHub is structured as a full-stack single-page React application with an Express backend proxy.

- **Frontend (`src/`)**: Modular React components, role-based portals (`DonorPortal`, `RequesterPortal`, `BloodBankPortal`, `AdminPortal`), public information pages, and smooth page transition overlays.
- **Backend (`server.ts`)**: Secure Express routes handling authentication, role verification, database transactions, donor matching, inventory management, and automated 42-hour request expiration.
- **Database Schema (`src/db/schema.ts`)**: Drizzle ORM definitions for users, donor profiles, requester profiles, blood banks, inventory batches, blood requests, donor responses, notifications, verifications, and audit logs.

## Project Structure

```text
DonorHub/
│
├── AGENTS.md
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── server.ts
├── index.html
├── metadata.json
├── firebase-applet-config.json
├── .env.example
├── .gitignore
│
├── public/
│   └── assets/
│
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   │
│   ├── components/
│   │   ├── TopNav.tsx
│   │   ├── PortalSubNav.tsx
│   │   ├── DonorHubLogo.tsx
│   │   ├── AmbientSilkBackground.tsx
│   │   ├── BloodIllustrations.tsx
│   │   ├── PageTransitionOverlay.tsx
│   │   ├── LocationPicker.tsx
│   │   ├── Maps.tsx
│   │   └── Charts.tsx
│   │
│   ├── pages/
│   │   ├── PublicPages.tsx
│   │   ├── AuthPages.tsx
│   │   ├── DonorPortal.tsx
│   │   ├── RequesterPortal.tsx
│   │   ├── BloodBankPortal.tsx
│   │   └── AdminPortal.tsx
│   │
│   ├── middleware/
│   │   └── auth.ts
│   │
│   ├── services/
│   │   ├── geo.ts
│   │   ├── matching.ts
│   │   ├── forecasting.ts
│   │   └── seed.ts
│   │
│   ├── db/
│   │   ├── schema.ts
│   │   ├── index.ts
│   │   └── drizzle.config.ts
│   │
│   ├── lib/
│   │   └── firebase.ts
│   │
│   └── types/
│       └── donorhub.ts
```

# 4. User Roles

The application must have exactly four roles.

1. `DONOR`
2. `REQUESTER`
3. `BLOOD_BANK`
4. `ADMIN`

Requester combines individuals and hospitals. Do not create a separate Hospital role.

## 4.1 DONOR

A donor is a registered individual willing to donate blood.

Features:
- Register and log in.
- Maintain donor profile, blood group, and contact details.
- Provide confirmed location during registration and update anytime.
- Toggle donation availability.
- Control phone contact-sharing consent.
- Receive matching blood requests and accept/decline without penalties.
- Log self-reported donation history.

## 4.2 REQUESTER

Requester combines individual blood requesters and hospitals.

Features:
- Register and log in (individual or hospital/organization).
- Provide confirmed location.
- Search donors by blood group and coordinates to find the nearest 10 eligible donors.
- View nearby blood banks and reported inventory.
- Contact consenting donors directly via device dialer.
- Create emergency blood requests and track status.

## 4.3 BLOOD_BANK

A registered blood bank can manage its profile and reported blood inventory.

Features:
- Register and submit verification documents.
- Maintain facility profile and operating hours.
- Manage component-level blood inventory batches with expiry tracking.
- Track incoming requests and inventory audit logs.

Only verified blood banks should receive verified status.

## 4.4 ADMIN

Admin manages and monitors the entire platform.

Features:
- Secure custom administrator login.
- Platform statistics, analytics, and demand forecasting charts.
- User management (view, activate/deactivate, role assignments).
- Blood bank verification approvals and rejections.
- Blood request and inventory monitoring.
- Audit logs and platform configuration settings.
- Dedicated admin profile editor.

### Custom Admin Panel Requirement

The administrator dashboard must be a completely custom interface developed using React, Tailwind CSS, and Chart.js.

Do not use default or built-in database admin panels as the user-facing administrator dashboard.

# 5. Mandatory Location System

Location is one of the core features of DonorHub.

Every applicable user must provide a confirmed location during registration (Donor, Requester, Blood Bank). Admin accounts are provisioned securely.

## Registration Location Workflow

1. User opens the registration page.
2. User provides basic account details.
3. Application requests browser location permission on startup.
4. If permission is granted, retrieve user coordinates.
5. Reverse geocode coordinates via Nominatim API into readable address.
6. Display detected address and allow manual map correction.
7. User confirms location.
8. Submit confirmed location to Express backend.
9. Validate and store location in PostgreSQL.

## Location Data

Store location information: Country, State, District, City, Locality, Address, Latitude, Longitude, and Location updated timestamp. Use Haversine distance formulas for spatial queries.

# 6. Donor Discovery and Matching

A requester can search for donors based on required blood group and current/selected location coordinates.

## Matching Workflow

1. Requester selects required blood group and search location.
2. Backend filters donors by exact blood group.
3. Excludes unavailable donors and unconsenting profiles.
4. Calculates Haversine distance from search coordinates.
5. Sorts donors closest first.
6. Returns the nearest 10 eligible matching donors.

## Call Button

Eligible donor listings include a `Call` button using a `tel:` link when the donor has enabled contact sharing and the requester is authorized. The phone number stays hidden on public listings.

# 7. Nearby Blood Bank Discovery

Requesters can discover nearby blood banks, sort by distance, view operating hours, reported blood inventory, inventory update timestamps, and map directions.

# 8. Blood Inventory Management

Blood banks can manage component-level stock (Whole Blood, Packed Red Cells, Platelets, Plasma, Cryoprecipitate) with collection and expiry dates. Expired stock is automatically excluded from available inventory totals.

# 9. Emergency Blood Requests & 42-Hour Expiration

Requesters can publish emergency requests with required units, urgency level (`CRITICAL`, `HIGH`, `MODERATE`, `SCHEDULED`), and hospital details. Requests active for more than 42 hours are automatically marked as `EXPIRED` by the backend.

# 10. Donor Response System

Donors can respond to requests (`ACCEPTED`, `DECLINED`, `WITHDRAWN`). Duplicate responses are prevented and requesters are notified.

# 11. Donation History

Tracks donation records, distinguishing between self-reported donation history and official verified donations.

# 12. Notification System

Provides in-app notifications for new requests, donor responses, request status changes, verification updates, and inventory updates.

# 13. AI Blood Demand Forecasting

Analyzes historical request patterns and regional demand to generate forecasted demand trends, visualized using Chart.js.

# 14. Custom Admin Dashboard

Fully custom React administrative portal providing user management, blood bank verification approvals, inventory monitoring, demand forecasting, audit logs, and system settings.

# 15. Database Design (Drizzle ORM & PostgreSQL)

- **Users**: Firebase UID, email, role, active status, verification status.
- **DonorProfiles**: Blood group, availability, contact consent, location coordinates.
- **RequesterProfiles**: Organization details, location.
- **BloodBanks**: Facility info, verification status, operating hours.
- **BloodInventory**: Component batches, units, collection & expiry dates.
- **InventoryHistory**: Audit history for inventory stock changes.
- **BloodRequests**: Emergency requests, urgency, status, 42-hour expiry timestamp.
- **RequestStatusHistory**: Status transition trail per blood request.
- **DonorResponses**: Acceptance/decline logs.
- **DonationHistory**: Past donation records (self-reported vs verified).
- **Notifications**: In-app notifications.
- **Verifications**: Blood bank license and verification submissions.
- **DemandPredictions**: Forecasted blood group demand snapshots.
- **AuditLogs**: Administrative audit trail.
- **PlatformSettings**: Configurable platform parameters.

# 16. URL & API Routing Structure

DonorHub uses client-side React SPA routing (`src/App.tsx` + `src/components/TopNav.tsx`) paired with an Express REST API (`/api/*` in `server.ts`).

## 16.1 Frontend Application URLs (SPA Routes)

### Public URLs
- `/` — Home landing page, emergency overview, and quick blood group selector.
- `/find-blood` — Nearest 10 eligible donor discovery & geolocation map search.
- `/blood-banks` — Nearby blood banks, operating hours, and reported inventory batches.
- `/how-it-works` — Step-by-step platform workflow for donors, requesters, and blood banks.
- `/about` — Platform mission, medical safety, and privacy standards.

### Authentication URLs
- `/login` — Public sign-in (Google Sign-In & email/password credentials).
- `/register` — Role registration (`DONOR`, `REQUESTER`, `BLOOD_BANK`) with mandatory GPS/map confirmation.

### Role Portal URLs
- `/portal` — Authenticated role workspace (`DonorPortal`, `RequesterPortal`, or `BloodBankPortal`) with horizontal tab sub-navigation (`PortalSubNav`).
  - Alias paths `/donor`, `/requester`, `/bloodbank` also resolve to `/portal`.
- `/adminpanel` — Dedicated, login-only custom administrator console (`AdminPortal`) strictly separated from public signup.

## 16.2 Backend REST API URLs (`server.ts`)

### Public & Discovery Endpoints
- `GET /api/health` — Backend health check.
- `GET /api/public/overview` — Aggregated public platform statistics and non-PII overview.
- `GET /api/donors/search` — Nearest 10 eligible matching donors via Haversine distance sorting.
- `GET /api/bloodbanks/nearby` — Nearby blood banks with non-expired inventory totals.

### Authentication & Session Endpoints
- `GET /api/auth/me` — Sync current Firebase/session user, role profile, and unread notification count.
- `POST /api/auth/register` — Complete role + confirmed location registration for Firebase users.
- `POST /api/auth/register-credentials` — Credential-based account registration with mandatory location.
- `POST /api/auth/login-credentials` — Credential-based user sign-in.
- `GET /api/auth/admin-status` — Check initial admin bootstrap and passcode configuration status.
- `POST /api/auth/admin-login` — Firebase-authenticated admin verification/bootstrap.
- `POST /api/auth/admin-credentials-login` — Custom admin credential login.

### Shared Location & Notification Endpoints
- `PUT /api/locations/me` — Update confirmed geographic coordinates and reverse-geocoded address.
- `GET /api/notifications` — Fetch current user's notifications.
- `PATCH /api/notifications/:id/read` — Mark a single notification as read.
- `POST /api/notifications/read-all` — Mark all notifications for the current user as read.

### Donor Endpoints (`/api/donor/*`)
- `GET /api/donor/dashboard` — Donor profile, matching open requests, history, and notifications.
- `PUT /api/donor/profile` — Update donor details, blood group, availability, and call-sharing consent.
- `POST /api/donor/requests/:requestId/respond` — Submit donor response (`ACCEPTED`, `DECLINED`, `WITHDRAWN`).
- `POST /api/donor/history` — Log self-reported past donation record.

### Requester Endpoints (`/api/requester/*`)
- `GET /api/requester/dashboard` — Requester profile, created requests, donor responses, and notifications.
- `PUT /api/requester/profile` — Update requester/hospital profile details.
- `POST /api/requester/requests` — Publish an emergency blood request (auto-expires after 42 hours).
- `POST /api/requester/requests/ping-donor` — Notify an eligible nearby donor for an active request.
- `PATCH /api/requester/requests/:id/status` — Update request status (`FULFILLED`, `CANCELLED`).
- `POST /api/requester/responses/:responseId/confirm-donation` — Confirm completed donation and record verified history.

### Blood Bank Endpoints (`/api/bloodbank/*`)
- `GET /api/bloodbank/dashboard` — Facility profile, verification state, inventory batches, and nearby requests.
- `PUT /api/bloodbank/profile` — Update blood bank facility information and operating hours.
- `POST /api/bloodbank/verification` — Submit license/verification documents for admin review.
- `POST /api/bloodbank/inventory` — Add a component-level blood inventory batch.
- `PATCH /api/bloodbank/inventory/:id` — Update unit counts or batch status (`AVAILABLE`, `RESERVED`, `EXPIRED`).

### Admin Panel Endpoints (`/api/admin/*`)
- `GET /api/admin/overview` — Platform-wide KPIs, charts, and operational summary.
- `PUT /api/admin/profile` — Update administrator profile details and password.
- `GET /api/admin/users` — List all registered users across roles.
- `PATCH /api/admin/users/:id` — Activate, deactivate, or manage user accounts.
- `GET /api/admin/donors` — Monitor donor profiles.
- `GET /api/admin/requesters` — Monitor requester/hospital profiles.
- `GET /api/admin/bloodbanks` — Monitor licensed blood banks.
- `GET /api/admin/verifications` — List pending and reviewed verification submissions.
- `POST /api/admin/verifications/:id/review` — Approve or reject blood bank verification.
- `GET /api/admin/requests` — Monitor all emergency blood requests (including 42h auto-expired).
- `GET /api/admin/inventory` — Monitor blood bank inventory across the network.
- `GET /api/admin/demand-forecast` — Fetch demand forecasting analytics.
- `POST /api/admin/demand-forecast/refresh` — Recompute blood demand forecasts from request history.
- `GET /api/admin/notifications` — List system/admin notifications.
- `POST /api/admin/notifications/broadcast` — Broadcast platform announcements.
- `GET /api/admin/audit-logs` — Inspect immutable administrative audit logs.
- `GET /api/admin/settings` — Read platform configuration settings.
- `PUT /api/admin/settings` — Update platform configuration settings.

# 17. Frontend Component Structure

- **Public Pages**: Home, Find Blood, Blood Banks, How It Works, About, Auth.
- **Portals**: `DonorPortal`, `RequesterPortal`, `BloodBankPortal`, `AdminPortal`.
- **Navigation**: `TopNav` and `RolePortalSubNav` with styled profile and blood group badges.
- **Theme**: Off White (`#F5F2ED`), Crimson Red (`#8B0D1A`), and Deep Black (`#0B0B0B`).

# 18. Security and Privacy

- Firebase Auth token verification and role-based backend middleware.
- Privacy protection masking exact donor coordinates in public listings.
- Comprehensive audit logging for administrative actions.

# 19. Medical Safety

- Strict blood group compatibility validation.
- Expiry tracking automatically invalidates outdated blood inventory.
- Verification workflows for licensed blood banks.

# 20. Development Roadmap

1. Project Setup & Database Schema Initialization.
2. Firebase Authentication & Role Routing.
3. Geolocation Detection & Map Integration.
4. Donor Discovery & Haversine Distance Matching.
5. Blood Bank Inventory & Expiry Management.
6. Emergency Requests & 42-Hour Automated Expiry.
7. Custom Admin Console & AI Demand Forecasting.
8. Testing, Linting, and Production Deployment.

# 21. Testing & Verification Requirements

- TypeScript compilation (`tsc`) and ESLint validation.
- Verification of Haversine distance calculations and nearest-donor sorting.
- Testing automated 42-hour request expiration logic.
- UI component and responsive layout validation.

# 22. Instructions for AI Coding Agents

1. Always use React, TypeScript, Tailwind CSS, Express, and Drizzle ORM.
2. Maintain the Off White canvas, Crimson Red accents, and Special Elite headings.
3. Always execute `compile_applet` and `lint_applet` after code changes to guarantee zero errors.

# 23. Final Acceptance Criteria

- Full user authentication across four distinct roles.
- Mandatory location registration with browser GPS detection.
- Nearest 10 donor matching with Haversine distance calculation.
- Consent-controlled direct call button.
- Blood bank inventory management with component tracking.
- Emergency blood requests with 42-hour automated expiration.
- Custom admin dashboard with analytics and audit logs.

# 24. API URL Structure

Verified against the active Express routes in `server.ts`:

```text
http://localhost:3000/
│
├── /api
│   │
│   ├── /health
│   ├── /public/overview
│   ├── /donors/search
│   ├── /bloodbanks/nearby
│   ├── /locations/me
│   │
│   ├── /notifications
│   │   ├── /:id/read
│   │   └── /read-all
│   │
│   ├── /auth
│   │   ├── /me
│   │   ├── /register
│   │   ├── /register-credentials
│   │   ├── /login-credentials
│   │   ├── /admin-status
│   │   ├── /admin-login
│   │   └── /admin-credentials-login
│   │
│   ├── /donor
│   │   ├── /dashboard
│   │   ├── /profile
│   │   ├── /requests/:requestId/respond
│   │   └── /history
│   │
│   ├── /requester
│   │   ├── /dashboard
│   │   ├── /profile
│   │   ├── /requests
│   │   ├── /requests/ping-donor
│   │   ├── /requests/:id/status
│   │   └── /responses/:responseId/confirm-donation
│   │
│   ├── /bloodbank
│   │   ├── /dashboard
│   │   ├── /profile
│   │   ├── /inventory
│   │   ├── /inventory/:id
│   │   └── /verification
│   │
│   └── /admin
│       ├── /overview
│       ├── /profile
│       ├── /users
│       ├── /users/:id
│       ├── /donors
│       ├── /requesters
│       ├── /bloodbanks
│       ├── /verifications
│       ├── /verifications/:id/review
│       ├── /requests
│       ├── /inventory
│       ├── /demand-forecast
│       ├── /demand-forecast/refresh
│       ├── /notifications
│       ├── /notifications/broadcast
│       ├── /audit-logs
│       └── /settings
```

# 25. Frontend URL Structure

Verified against client-side SPA routing (`src/App.tsx`) and portal sub-navigation (`src/components/PortalSubNav.tsx`):

Base URL: `http://localhost:3000`

1. Public
- `/` — Home
- `/find-blood` — Nearest 10 eligible donor search & map
- `/blood-banks` — Nearby blood banks & reported inventory
- `/how-it-works` — Role workflow overview
- `/about` — Privacy & medical safety notice
- `/login` — Sign-in page
- `/register` — Role registration with mandatory location

2. Donor (`/portal` or `/donor/*` alias → `DonorPortal` tabs)
- `overview` — Summary, quick links & nearby matching requests
- `requests` — Active matching blood requests (Accept / Decline / Withdraw)
- `request-blood` — Create emergency blood request & track responses
- `profile` — Blood group, availability toggle & call consent
- `location` — Confirmed location & map coordinates
- `history` — Self-reported & verified donation history
- `notifications` — In-app alerts

3. Requester (`/portal` or `/requester/*` alias → `RequesterPortal` tabs)
- `overview` — Workspace overview & quick stats
- `create-request` — Publish emergency blood request
- `requests` — Manage created requests & confirm completed donations
- `profile` — Organization/requester profile & confirmed location
- `notifications` — In-app alerts

4. Blood Bank (`/portal` or `/bloodbank/*` alias → `BloodBankPortal` tabs)
- `overview` — Facility summary & verification state
- `inventory` — Manage component batches & expiry dates
- `history` — Inventory audit history
- `requests` — Incoming nearby emergency requests
- `verification` — Submit license & verification documents
- `location` — Facility address & map coordinates
- `reports` — Stock analytics & summaries
- `notifications` — In-app alerts

5. Admin (`/adminpanel` → `AdminPortal` tabs, strictly login-only)
- `dashboard` — Platform KPIs & overview
- `profile` — Administrator profile & password settings
- `users` — User management & role activation
- `verifications` — Blood bank verification approvals/rejections
- `requests` — Emergency & 42h auto-expired request monitoring
- `inventory` — Network-wide inventory monitoring
- `analytics` — Blood group & regional charts
- `forecast` — Historical & synthetic demand forecasting
- `audit` — Immutable administrative audit logs

