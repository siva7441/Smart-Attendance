# 05 · ERP Bridge, Google Login, College Website & Setup

## 1. How the ERP bridge works (code only, invisible)
```
Faculty taps "Save Attendance"
        │
        ▼
AttendanceController saves to the app database
        │  (also computes Regular % and Period %)
        ▼
ErpSyncQueue table (outbox)          ← invisible to the UI
        │
        ▼
ErpSyncWorker (background, every 15 s)
        │  POST over HTTPS to the college domain
        ▼
https://erp.yourcollege.ac.in/api/attendance/regular   (or /period)
        │
        ▼
Attendance appears in the ERP like normal
```
- Faculty mark attendance **only in this app**. They then see the same attendance in the ERP.
- The ERP portal has **no screen or setting** for this app. It just receives data.
- If the ERP is down, items stay `Pending` and retry (up to 8 times), so nothing is lost.
- The UI never says "ERP", "sync", or shows any ERP status. Only developers can see `ErpSyncQueue` in the database.

### Turning it on
1. Ask the college ERP / IT team for:
   - the **API base URL** on the college domain
   - an **API key or service account** for this app
   - the **exact endpoint paths and JSON format** for regular and period attendance
2. Put the base URL in `appsettings.json` → `Erp:BaseUrl`.
3. Put the key in user-secrets (never in Git):
   ```bash
   dotnet user-secrets init
   dotnet user-secrets set "Erp:ApiKey" "THE_KEY_FROM_IT_TEAM"
   dotnet user-secrets set "Erp:Enabled" "true"
   ```
4. Edit the two paths and the payload shape in `Services/ErpBridge.cs` and `AttendanceController.QueueForErp` to match the ERP's real format.

### Payload sent today (adjust to the ERP's format)
```json
{
  "kind": "Regular",
  "classId": 1,
  "date": "2026-12-19",
  "session": "Morning",
  "period": null,
  "subject": null,
  "markedBy": "faculty@yourcollege.ac.in",
  "records": [
    { "registerNumber": "TEST0001", "status": "Present", "regularPercent": 92.5, "periodPercent": 90.0 }
  ]
}
```

### Important honesty notes
- **I don't know your college's ERP API.** The URL, paths, and JSON above are placeholders. The ERP team must provide the real ones.
- Use an **official API key / service account**. Do **not** store faculty ERP passwords or log in to the ERP page by automation/scraping. That breaks college IT rules, is fragile, and is a security risk.
- Get **written permission** from the college IT / ERP admin before connecting. Without an official API, the app still works fully on its own, and `Erp:Enabled` stays `false`.
- Student data is personal data: keep HTTPS on, keep the database protected, and only keep what the college allows.

## 2. Google sign-in
1. Go to **Google Cloud Console** → create a project → **APIs & Services → OAuth consent screen**.
   - If your college uses Google Workspace, choose **Internal** so only college accounts can sign in.
2. **Credentials → Create Credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins: `http://localhost:5173` (and your real site later).
3. Copy the **Client ID** into `appsettings.json` → `Google:ClientId`.
4. The frontend gets the Client ID from `/api/config/public`, so there is only one place to set it.

The API then:
- validates the Google token on the server,
- requires a verified email ending with `@yourcollege.ac.in`,
- creates the faculty account automatically on first Google login.

## 3. College website link (opens inside the app)
- Set `College:WebsiteUrl` and `College:Name` in `appsettings.json`.
- The **globe tile** on the login page and the **College Website** menu card open `Website.jsx` (an in-app glass-framed page).
- Some sites block embedding. If it stays blank, use the open-in-browser icon in the top bar. For a true always-works in-app view in a mobile build, use a WebView (Capacitor/React Native).

## 4. Create account rules
- Needs: full name, employee ID, department, **college-domain email**, password (8+ characters).
- Passwords are hashed with BCrypt. Plain passwords are never stored.
- Login works with college email **or** employee ID.
- "Forgot Password?" currently shows a message. A real reset needs an email sender (SMTP/SendGrid) — add it later as an extra step.

## 5. Run everything (first time)
```bash
# Terminal 1 — backend
cd SmartAttendance.Api
dotnet ef database update
dotnet run

# Terminal 2 — frontend
cd smart-attendance-web
npm run dev
```
Open `http://localhost:5173`. Sequence you should see:
Loading page → Login page (blue/white glass) → Create account or Google → Home → Mark Attendance.

## 6. Test checklist
- [ ] Loading page appears, then login.
- [ ] Non-college email is rejected on register and Google.
- [ ] Login with email and with employee ID works.
- [ ] Remember Me keeps you signed in after closing the browser.
- [ ] Regular → Morning: mark all, save, reopen → marks load back.
- [ ] Regular → Afternoon is independent of Morning.
- [ ] Period P1–P8 saves separately and never changes regular data.
- [ ] Present / Absent / OD buttons sit in one horizontal line.
- [ ] Students page shows Regular % and Period %; below 75% is outlined.
- [ ] Dark mode (moon button) still looks glass + blue.
- [ ] No "ERP" text anywhere in the UI.
- [ ] With `Erp:Enabled=true` and a test endpoint, `ErpSyncQueue` rows change `Pending → Sent`.

## 7. Next steps (after this works)
1. Import real class lists (CSV/Excel upload for admin or a one-time script).
2. Time-table linked periods (auto-fill subject per period).
3. Edit lock (e.g., faculty can edit only for 24 h).
4. Password reset by email.
5. Deploy: Azure App Service / any Windows or Linux server for the API; Vercel / Netlify / same server for the web app; HTTPS required.
6. Mobile app: wrap the React app with Capacitor to get a real in-app WebView and install on phones.

## 8. Ready-to-paste prompt for an AI coding assistant (Copilot / Claude)
```
Build the "Smart Faculty Attendance" app exactly as described in the 5 markdown files:
- Backend: C# ASP.NET Core 8 Web API, EF Core, JWT, Google login, BCrypt.
- Frontend: React JS (JavaScript only), HTML, CSS, Vite.
- Faculty-only. Regular attendance (Morning/Afternoon) plus Period-wise attendance (P1-P8).
- Each student row: Present, Absent, OD buttons in ONE horizontal line.
- All UI glass-style, blue and white, following the uploaded neomorphic login image.
- Loading page, login page (Google, Create Account, College Website tile), create-account page.
- ERP bridge in code only (outbox table + background worker + HttpClient to the college domain). No ERP text or screen anywhere in the UI.
Follow the folder structures and rules in 01_PROJECT_RULES_AND_SCOPE.md strictly.
```
