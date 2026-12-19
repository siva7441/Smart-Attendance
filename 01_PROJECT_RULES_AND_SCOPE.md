# 01 · Project Rules & Scope — Smart Faculty Attendance App

> Read this file first. Every other file follows these rules strictly.

## 1. What the app is
A **simple, faculty-only** attendance app.
Faculty log in, pick a class, mark attendance, and the data is bridged **silently** to the college ERP.
Students do **not** log in. Students only appear as records inside the faculty's class list.

## 2. Hard rules (do not break)
| # | Rule |
|---|------|
| R1 | **Faculty only.** No student / admin login. One role: `Faculty`. |
| R2 | **Backend language: C#** (ASP.NET Core Web API, .NET 8). |
| R3 | **Frontend:** React JS (JavaScript, not TypeScript) + HTML + CSS. |
| R4 | **Regular attendance** = Morning (FN) + Afternoon (AN) session. This is the main feature. |
| R5 | **Period-wise attendance** (Period 1–8) is an **added feature on top of** regular attendance. Regular attendance stays unchanged. |
| R6 | Each student row has **three buttons in one horizontal line: Present · Absent · OD**. Faculty taps one. |
| R7 | **ERP bridge exists in code only.** No ERP page, button, menu, setting, or text anywhere in the UI. |
| R8 | The ERP portal does **not** show or know about this app. The app only pushes data to the ERP through the college domain API. |
| R9 | Attendance % is calculated by the app and also sent to the ERP, so faculty see it here and it also appears in the ERP. |
| R10 | **All UI is glass style** — buttons, text fields, menus, student details cards, attendance buttons, dialogs. |
| R11 | **Colours: blue + white only** (taken from the uploaded neomorphic login image). |
| R12 | A **loading page** (splash) shows when the app opens. |
| R13 | Login page must follow the uploaded image layout exactly (see file 02). |
| R14 | Login options: username/email + password, **Google sign-in**, **Create account**, and a **College Website** link that opens inside the app. |
| R15 | Only college-domain emails (e.g. `@yourcollege.ac.in`) may register or sign in. |

## 3. Attendance model

### Regular attendance (existing feature)
- One record per student, per date, per session: `Morning` or `Afternoon`.
- Status: `Present`, `Absent`, `OD` (On Duty).

### Period-wise attendance (new feature, added next to regular)
- One record per student, per date, per period number (1–8), with subject.
- Same three statuses.
- It is a separate tab/option beside Regular. It never overwrites regular records.

### Percentage calculation (done in the app)
```
Regular %  = (Present + OD) sessions  ÷  total sessions held  × 100
Period %   = (Present + OD) periods   ÷  total periods held   × 100
```
- **OD counts as attended** (standard in Anna University affiliated colleges). Change this in one place if your college differs: `AttendanceCalculator.cs`.
- Warning flag if any % is below **75%**.

## 4. App flow
```
Loading page → Login / Create account / Google
            → Home (glass menu)
                 ├─ Mark Attendance
                 │     ├─ Regular  (Morning | Afternoon)
                 │     └─ Period   (Period 1–8)
                 ├─ Students (glass detail cards)
                 ├─ My Attendance View (see what was marked + %)
                 └─ College Website (opens inside the app)
```
Behind the scenes (no UI): every saved attendance → ERP sync queue → college-domain ERP API.

## 5. Files in this pack
| File | Content |
|------|---------|
| `01_PROJECT_RULES_AND_SCOPE.md` | This file |
| `02_UI_UX_GLASS_DESIGN.md` | Colours, glass CSS, every screen layout |
| `03_BACKEND_CSHARP.md` | Complete C# ASP.NET Core code |
| `04_FRONTEND_REACT.md` | Complete React JS + CSS code |
| `05_ERP_BRIDGE_GOOGLE_SETUP.md` | ERP bridge, Google login, college website, setup, deployment, AI prompt |
