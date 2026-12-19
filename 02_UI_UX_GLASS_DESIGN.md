# 02 · UI / UX — Glass Design (Blue + White)

Follows the uploaded **Premium Neomorphic Login Page** image strictly.

## 1. Colour palette (taken from the image)
| Token | Value | Use |
|-------|-------|-----|
| `--bg-1` | `#F1F5FD` | Page background (top) |
| `--bg-2` | `#DCE6F8` | Page background (bottom) |
| `--blue-1` | `#2F6BFF` | Primary gradient start |
| `--blue-2` | `#3B4DE8` | Primary gradient end |
| `--blue-deep` | `#1E3FD0` | Logo / strong accents |
| `--navy` | `#0B1033` | Headings ("Welcome Back") |
| `--slate` | `#5B6B94` | Placeholders, sub-text, icons |
| `--link` | `#0A4BFF` | "Forgot Password?" and links |
| `--glass` | `rgba(255,255,255,0.55)` | Glass fill |
| `--glass-border` | `rgba(255,255,255,0.85)` | Glass edge highlight |
| `--shadow` | `rgba(70,110,230,0.25)` | Soft blue glow |

Status colours (kept inside the blue/white family, tinted glass):
| Status | Selected look |
|--------|---------------|
| Present | Solid blue gradient, white text |
| Absent | White glass, navy text, blue-outlined, small dot marker |
| OD | Light-blue glass `#BBD0FF`, navy text |

> Absent uses a *different shape cue* (dot + outline) instead of red so the app stays blue/white as required. If you later want red for absent, change `--absent` in CSS only.

## 2. Glass rules (apply to EVERYTHING)
Every button, text field, menu, card, dialog, and attendance button uses the same recipe:
```css
background: rgba(255,255,255,0.55);
backdrop-filter: blur(18px) saturate(160%);
border: 1px solid rgba(255,255,255,0.85);
border-radius: 22px;
box-shadow: 0 10px 30px rgba(70,110,230,0.18),
            inset 0 1px 0 rgba(255,255,255,0.9);
```
Pressed state: shadow shrinks, `transform: scale(.98)`.
Background has soft blurred blue circles (top-left, right-middle, bottom-left, bottom-right) exactly like the image.

## 3. Screens

### 3.1 Loading page (splash)
- Same gradient background and corner circles.
- Centre: the logo card (rounded-square glass, ~140 px) with the blue wave logo, gently pulsing.
- Below: app name **"Smart Attendance"** in navy, tagline *"Mark · Track · Simplify"* letter-spaced.
- A thin glass progress bar fills in ~2 s, then goes to Login (or Home if already signed in).

### 3.2 Login page — copy the uploaded image
Top to bottom:
1. **Moon icon button** (glass square) top-right → toggles dark mode (optional; blue-navy glass in dark).
2. **Logo card** — large rounded-square glass tile with the three-wave blue logo.
3. **"Welcome Back"** — bold, navy, ~36 px.
4. **"Sign in to continue"** — small, letter-spaced (`letter-spacing: .25em`), slate.
5. **Field 1** — glass pill, user icon, placeholder *"College Email or Username"*.
6. **Field 2** — glass pill, lock icon, placeholder *"Password"*, eye icon on the right to show/hide.
7. Row: glass **checkbox "Remember Me"** (blue when checked) ⟷ **"Forgot Password?"** (blue link).
8. **Login button** — full-width blue gradient pill, white bold "Login", arrow in a glass circle on the right, blue glow underneath.
9. Divider: line — **OR CONTINUE WITH** — line (letter-spaced, small).
10. Three glass square tiles in a row:
    - **Google** (opens Google sign-in)
    - **College Website** (globe icon → opens the college site inside the app)
    - **Create Account** (user-plus icon → registration screen)
11. Footer tagline, letter-spaced: **MARK • TRACK • SIMPLIFY**
12. Bottom-right small text: **MORE THAN / AN ATTENDANCE / APP** with a short blue line (optional, like the image).

### 3.3 Create Account page
Same background + glass fields: Full Name, Employee ID, Department, College Email (must match college domain), Password, Confirm Password, blue gradient **Create Account** button, glass **Sign up with Google** tile, "Already have an account? Login" link.

### 3.4 Home (menu)
- Top glass bar: faculty name + small avatar circle, moon toggle.
- **Glass menu cards** in a 2×2 grid, big icons, navy text:
  1. Mark Attendance
  2. Students
  3. Attendance View
  4. College Website
- Bottom glass navigation bar (Home · Mark · Students · Profile).

### 3.5 Mark Attendance page
Top controls (all glass):
- Class selector (Year / Department / Section) — glass dropdown.
- Date picker — glass.
- **Mode switch** (glass segmented): **Regular | Period**
  - Regular → second switch: **Morning | Afternoon**
  - Period → chips **P1 P2 P3 P4 P5 P6 P7 P8** + Subject field

Student list — each student is **one glass row**:
```
┌──────────────────────────────────────────────────────────┐
│ 01  ARUN KUMAR            [ Present ] [ Absent ] [ OD ]  │
│     Reg No: 2211xxxxx                                    │
└──────────────────────────────────────────────────────────┘
```
- The three buttons sit **horizontally in one line**, same size, glass.
- Tap one → it becomes selected (Present = blue gradient; Absent = white outlined; OD = light-blue).
- Header row has quick glass chips: **All Present · All Absent · Clear**.
- Sticky bottom bar: live counts (`Present 52 · Absent 6 · OD 2`) + blue gradient **Save Attendance** button.
- After save → glass toast "Attendance saved". (Nothing about ERP is ever shown.)

### 3.6 Students page
- Glass search field at top (name / register number).
- Each student = glass card with avatar circle, name, reg no, **Regular %** and **Period %** as small glass chips; card turns outlined-blue warning if below 75%.
- Tap card → **Student Details** glass sheet: photo/initial, reg no, class, parent phone (optional), regular % ring, period % ring, last 10 days history as small glass dots.

### 3.7 Attendance View
- Pick date + mode → read-only glass list of what was marked, with totals and the % summary. Edit button re-opens the marking page for that date.

### 3.8 College Website
- Full-screen glass-framed in-app browser (iframe / WebView) pointing to the college site from config.
- Glass top bar with Back and Reload. If the site blocks iframes (`X-Frame-Options`), show a glass card "Open in browser" button as fallback.

## 4. UX details
- Mobile-first, max-width 480 px centered on desktop.
- Minimum tap size 44 px.
- Font: **Inter** (or "Poppins") — headings 700, body 500.
- Transitions 200 ms ease; loading skeletons are glass shimmer.
- Remember Me stores only the login token (not the password).
