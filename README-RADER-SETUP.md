# RADER Captain App (updated starter)

This archive contains the React/Vite captain frontend and Spring Boot backend from the supplied project, with an initial live-duty/location workflow and an admin email deep link.

## Included changes

- Admin notification email now includes the captain name, email, ID, and a link to `/admin/dashboard?captainId=<id>` after the first complete document submission. The dashboard requires an admin login and then opens that captain's pending application.
- Added authenticated captain APIs: `PUT /api/captain/duty` and `POST /api/captain/location`. Only an authenticated, approved captain can update duty/location.
- Added admin-only `GET /api/admin/live-captains`; the dashboard polls it every 10 seconds; entries with no location update for 75 seconds are marked off duty and shows Google Maps embeds for captains on duty.
- Captain home page has On Duty/Off Duty controls and browser geolocation tracking. Location sharing stops when the captain goes Off Duty or leaves the page.
- Removed credentials that were embedded in the uploaded `application.properties`; configure secrets through environment variables instead.
- Added `.env.example` files.

## Important setup

### 1. Rotate exposed credentials first
The uploaded archive contained a database password and Brevo SMTP credential. Treat both as compromised: change the MySQL password and regenerate/revoke the Brevo SMTP key before running this project. Do not reuse the values from the old archive.

### 2. Backend

Requirements: Java 21, Maven (or the included Maven wrapper), and MySQL. Create database `radercaption`, then set environment variables before starting Spring Boot:

- `DB_URL` (example `jdbc:mysql://localhost:3306/radercaption`)
- `DB_USERNAME`
- `DB_PASSWORD`
- `BREVO_SMTP_USERNAME`
- `BREVO_SMTP_PASSWORD` (new SMTP key)
- `RADER_MAIL_FROM` (verified sender address in Brevo)
- `RADER_ADMIN_EMAIL`
- `RADER_ADMIN_PASSWORD` (used to create the first admin account)
- `FRONTEND_URL` (example `http://localhost:5173`)
- `FRONTEND_ORIGIN` (the exact browser origin, e.g. `http://localhost:5173`)
- `SESSION_COOKIE_SAME_SITE` (`lax` locally; use `none` for cross-site Vercel/Render hosting)
- `SESSION_COOKIE_SECURE` (`false` locally; use `true` when hosted over HTTPS)

Then run `mvn spring-boot:run` from `RaderCaptain`. On Windows, `mvnw.cmd spring-boot:run` can be used if Maven Wrapper can download its configured Maven distribution.

### 3. Frontend

From `Rader_Taxi`, run `npm install`, copy `.env.example` to `.env`, set `VITE_API_BASE_URL=http://localhost:8080`, then run `npm run dev`.

The signup flow creates a pending captain session so document upload is authenticated and tied to the signed-in captain. Rejected captains can sign in and upload corrected documents; the application returns to pending review.

The browser must be on HTTPS (or localhost) for geolocation. Captains must allow location permission. Google Maps embeds use the Maps URL; test this in the target browser/network.

## Main flow

1. Captain signs up and uploads all five documents.
2. Backend saves the documents and sends the admin notification email.
3. Captain is signed in with a restricted pending session and waits on the Verification page.
4. Admin opens the email link, logs in, reviews the captain documents, and approves/rejects.
5. The Verification page checks status every five seconds; after approval it automatically redirects the still-signed-in captain to Home. Rejected captains can log in and upload corrected documents.
6. Captain turns On Duty.
5. Browser sends GPS coordinates to the backend while On Duty. Admin dashboard displays active captains on the map.

## Known limitations / production checklist

This is not yet a complete Rapido-like dispatch platform. It is a captain onboarding, approval, and basic live-location foundation. It does not implement passenger booking, ride assignment, trip lifecycle, fare calculation, payments, SOS, route navigation, background GPS after the browser is closed, or push notifications.

Before production: add HTTPS deployment, rate limits, audit logs, file malware/content validation, retention rules for identity documents, admin logout/session expiry, CSRF protection appropriate to cookie sessions, and integration tests. Do not expose document URLs publicly.

## Build verification

The source archive's installed `node_modules` were Windows-specific and were not included. Run `npm install` on your machine before building. Backend compile could not be completed in this environment because Maven Wrapper could not download Maven from Maven Central. Run `mvn test` locally and resolve any environment-specific dependency issues before deployment.
