# Clean City Reporter

Citizen reporting website and admin dashboard. Citizens can create accounts, submit reports linked to their account, and view and track their own reports. Reports are stored in MongoDB and can also be tracked by report ID. Admins can filter reports, change their status, and add an update that citizens can see.

## Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB Atlas connection string

## Run locally

1. Open a terminal in this folder and install dependencies: `npm install`.
2. Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Use a long random JWT secret and a strong unique admin password. `CLIENT_ORIGIN` can stay as `http://localhost:3000`.
3. Start MongoDB if using a local database.
4. Run `npm start` and open `h1`.
5. Open `http://localhost:3000/login.html`. Use the configured admin credentials for the admin dashboard, or create/sign into a citizen account for the user dashboard.

The app has three main pages plus one shared authentication page: `/` is the public home page, `/login.html` is the single sign-in page for users and admins (citizen account creation is also available there), `/user.html` is the citizen dashboard, and `/admin.html` is the admin dashboard. Sign-in identifies the account role and opens the matching dashboard. The dashboards use separate session tokens and role-protected API routes.

Admin passwords can be stored as bcrypt hashes. Generate one with `node -e "require('bcryptjs').hash('your-strong-password', 12).then(console.log)"` and put the resulting hash in `ADMIN_PASSWORD`.

## Features

- Citizen report submission with optional JPG, PNG or WebP photo (up to 5 MB)
- Citizen account registration and sign-in; each report is associated with its submitting account
- A private “My Reports” list for the signed-in citizen
- Unique report IDs and public status tracking
- Admin sign-in with an eight-hour JWT session and rate-limited login
- Admin report list with status/type filters and search
- Status workflow: Submitted → Under Review → In Progress → Resolved
- Admin notes visible in public report tracking
- MongoDB persistence; uploaded images are stored in the local `uploads/` folder

## API overview

- `POST /api/auth/login` — role-aware admin or citizen sign-in
- `POST /api/auth/register` — create a citizen account
- `POST /api/auth/user-login` — citizen sign-in
- `GET /api/auth/me` — get the signed-in citizen account
- `POST /api/reports` — submit a report (`multipart/form-data`, citizen token required)
- `GET /api/reports/mine` — list reports belonging to the signed-in citizen
- `GET /api/reports/:reportId` — public tracking lookup
- `GET /api/reports/stats` — public aggregate counts
- `GET /api/reports` — admin report list (Bearer token required)
- `PATCH /api/reports/:id` — change status and/or admin note (Bearer token required)
- `GET /api/health` — server health

Before deploying publicly, use HTTPS and durable/private image storage appropriate to your hosting provider. Keep `.env` private and back up MongoDB.
