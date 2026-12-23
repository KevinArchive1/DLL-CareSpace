# DLL CareSpace — Consultation System Plan

## Goal
**DLL CareSpace** is primarily a public **infographic / wellness information website** with AI support tool links and guidance content, plus a logged-in **consultation booking and chat feature**.

Visual/content reference: `958209135_1226816666969568_2872019328543693486_n.jpg` (Mindful Balance layout), adapted to **DLL CareSpace — AI + You, A Healthier, Happier You** with "consultants" instead of "Guidance Office".

Stack: **Django 5.2 + Django REST Framework + SimpleJWT** (`backend/`) and **React + Vite** (`frontend/`).

## Public website (no login required)
Adapted from the reference image's structure:
- **Header / navigation:** DLL CareSpace brand + "AI + You, A Healthier, Happier You"; links: Home, Explore AI Tools, Emotional Intelligence, Counseling, About, plus Sign In
- **Hero:** "Your feelings matter. Support can start here." Message about using AI for reflection with balance and reaching out to consultants for professional support. CTAs: **Explore AI Support Tools**, **Schedule with a Consultant**
- **AI Support Tools section:** external links with short descriptions — **ChatGPT** (express thoughts, journal, get support), **Wysa** (friendly AI companion for mental health), **Youper** (track mood, build healthier habits), **Claude** (reflect, explore, find clarity), plus **Explore More Tools**. Static content only; no backend.
- **Human support section:** "Prefer to talk to a person?" → **Connect with a Consultant / Book a Counseling Session**
- **Appointment prompt section:** "A gentle reminder: Choose a date and preferred time to request a student counseling appointment. The consultant will confirm your schedule." → **Request an Appointment**
- **Infographic / guidance section:** "You deserve support, online and offline" — use AI to reflect, not depend; protect personal information; maintain connections with friends, family, and trusted people; seek professional support when concerns become difficult
- **Help cards / footer:** Privacy Reminder, Consultant support, Emergency Support

Clicking any appointment/consultant CTA opens sign-in or registration first, then the role dashboard.

**Visual direction (chosen default, adjustable after seeing the UI):** calming soft blue/teal and sage palette with warm cream accents, rounded cards, clean sans-serif typography, generous spacing, mobile-first responsive layout.

## Roles & permissions
Three roles in one `User` table (`role`: `student` | `consultant` | `admin`).

| Capability | Student | Consultant | Admin |
|---|---|---|---|
| Self-register | Yes (student ID as username) | No (admin-created) | No (admin-created) |
| Manage all accounts (create, edit, deactivate/reactivate) | No | No | Yes |
| Set unavailability | No | Own only | No |
| Request appointments | Yes (own) | No | No |
| View appointments | Own only | Requests/bookings with them | All (read-only) |
| Confirm / reject / cancel / complete | Cancel own | Confirm, reject, cancel, complete own | No |
| Read/write chat | Own appointments only | Own appointments only | **No** |
| Receive notifications | Status changes & cancellations | New appointment requests | No |

Safeguards for admin account management: an admin cannot deactivate or demote themselves, and the last active admin cannot be removed.

**Chat privacy rule:** access to a message thread is restricted to the student and consultant of that appointment. Other students, other consultants, and admins have no access.

## Data model
- **User** — `username`, `email`, `password`, `role`, `display_name`, `is_active`. No separate role profiles.
- **Unavailability** — `consultant` (FK User), `date`, optional `start_time` / `end_time` (blank = whole day blocked). Consultant can only manage their own rows.
- **Appointment** — `student` (FK User), `consultant` (FK User), `visit_at` (single date + time the student goes to the office; **no duration / end time**), `topic`, `status` (`pending` | `confirmed` | `cancelled` | `completed`), `created_at`, `updated_at`. Unique constraint on `(consultant, visit_at)` for active statuses (`pending`, `confirmed`) prevents double-booking.
- **Notification** — `recipient`, `appointment`, `kind` (`booking_request` | `booking_confirmed` | `booking_rejected` | `booking_cancelled`), `message`, `is_read`, `created_at`.
- **Message** — `appointment` (FK), `sender` (FK User), `body`, `created_at`, `read_at`. Permission check: caller must be the appointment's student or consultant.

## Booking rules
- **Open booking, no fixed hours:** student picks a consultant, date, time, and topic. The UI offers selectable times (e.g. 30-minute increments as a picker convenience, not a duration); the backend accepts any valid timestamp.
- Rejected on creation if: time is in the past, falls on an unavailable day or inside an unavailable time range, another active (`pending` or `confirmed`) booking exists for that consultant at the same `visit_at`, or beyond the booking window (default 60 days ahead).
- New booking starts as **`pending`** and creates a `booking_request` notification for the consultant.
- Consultant **confirms** (`confirmed`, notifies student) or **rejects** (`cancelled`, notifies student). Cancelling frees the `visit_at`.
- **Consultant blocks time overlapping active bookings:** those `pending`/`confirmed` appointments are **automatically cancelled** and affected students receive a `booking_cancelled` notification.
- Timezone: `USE_TZ = True`, stored in UTC, displayed in one configured campus `TIME_ZONE` (no per-user timezone switching in v1).

## Chat lifecycle
- Chat is attached to the appointment; only that appointment's student and consultant can read or send messages.
- Available once the appointment is **`confirmed`** (not while `pending`).
- **Completed** or **cancelled**: history stays readable, **read-only** (no new messages).
- Empty/oversized messages rejected; ordered by time; no message content exposed in admin endpoints.

## API outline (`/api/v1/`)
- **Auth:** `POST /auth/login/`, `POST /auth/refresh/`, `POST /auth/logout/`, `GET/PATCH /auth/me/`, `POST /auth/register/` (students), `POST /auth/change-password/`
- **Admin (admin only):** `GET/POST /admin/accounts/`, `GET/PATCH/DELETE /admin/accounts/{id}/` — create, edit, deactivate/reactivate any role
- **Appointments:**
  - `GET /appointments/availability/?consultant_id=&from=&to=` — unavailable days/ranges and busy times
  - `POST /appointments/` (student → `pending`), `GET /appointments/` (role-scoped)
  - `POST /appointments/{id}/confirm/`, `POST /appointments/{id}/reject/` (consultant)
  - `POST /appointments/{id}/cancel/` (student or consultant), `POST /appointments/{id}/complete/` (consultant)
  - `GET /appointments/notifications/`, `PATCH /appointments/notifications/{id}/read/`
  - `GET/POST /appointments/unavailability/`, `DELETE /appointments/unavailability/{id}/` (consultant's own; auto-cancels conflicting appointments)
- **Chat:** `GET/POST /appointments/{id}/messages/` (participants only; POST only when `confirmed`)

## Frontend structure
```
DLL CareSpace/
├── PLAN.md
├── backend/                 # Django project
│   ├── config/              # settings (dev/prod), urls, wsgi
│   ├── accounts/            # User, auth, admin account management
│   ├── booking/             # unavailability, appointments, notifications
│   └── chat/                # appointment messages
└── frontend/                # React + Vite
    └── src/
        ├── api/             # fetch client + JWT handling
        ├── pages/
        │   ├── public/      # Home, AI Tools, Emotional Intelligence, Counseling, About
        │   ├── auth/        # Login, Register
        │   ├── student/     # Dashboard, Book, My Appointments, Chat
        │   ├── consultant/  # Dashboard, Requests, Unavailability, Chat
        │   └── admin/       # Account Management, Bookings Overview
        └── components/      # shared layout, cards, nav, forms
```
- **Styling convention:** CSS Modules for everything. `src/styles/global.css` holds only design tokens and base resets; `src/styles/ui.module.css` holds shared primitives (`container`, `btn`, button variants); each component/page has its own `*.module.css`. No global class names.
- Public pages are static infographic content plus external AI tool links (no API calls).
- Role-specific dashboards appear after sign-in; navigation adapts to the signed-in role.

## Build order
1. Project skeletons: Django in `backend/`, Vite in `frontend/`, dependencies, CORS, `.env.example`
2. Auth, roles, `create_admin` management command
3. Public infographic pages + AI tool links (layout matched to the reference)
4. Unavailability, request/confirm booking flow, auto-cancel on block, notifications
5. Chat API with participant-only permissions and read-only lifecycle
6. Role dashboards & admin account management in the frontend
7. Backend tests, frontend build, README, run instructions

## Still open (can decide during implementation)
- Booking window (default 60 days) and max active requests per student (default unlimited unless you want a cap)
- Deployment target: local dev only, or a school-server setup like your existing `production/` folder
- Demo/seed data

## Out of scope for v1
Email/SMS delivery, PDF exports, background workers, file attachments, audit/privacy program, and analytics.
