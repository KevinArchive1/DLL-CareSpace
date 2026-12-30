# DLL carespace

**AI + You, A Healthier, Happier You**

DLL carespace is primarily a public wellness infographic website with curated external AI support tool links, plus a logged-in student↔consultant appointment and chat system.

- **Backend:** Django 5.2 + Django REST Framework + SimpleJWT (`backend/`)
- **Frontend:** React 19 + Vite 6 + React Router (`frontend/`)
- **Styling:** CSS Modules throughout. `frontend/src/styles/global.css` contains only design tokens and base resets; `ui.module.css` holds shared primitives; each component/page has its own `*.module.css`. No global class names or inline layout styles.

See [PLAN.md](PLAN.md) for the full specification.

## Features

### Public website (no login required)
- Hero, AI support tools (ChatGPT, Wysa, Youper, Claude + expandable list), emotional intelligence & digital balance guidance, counseling support section, appointment steps, privacy and emergency reminders.
- AI tool links open external sites; public content makes no API calls.
- Consultation CTAs lead to sign-in/registration, then to the role dashboard.

### Roles
| Capability | Student | Consultant | Admin |
|---|---|---|---|
| Self-register (student ID as username) | Yes | No | No |
| Manage accounts (create/edit/deactivate/reactivate) | No | No | Yes |
| Set own unavailability | No | Yes | No |
| Request appointments | Yes | No | No |
| View appointments | Own only | Own only | All (read-only) |
| Confirm / reject / cancel / complete | Cancel own | Confirm, reject, cancel, complete own | No |
| Appointment chat | Own appointments | Own appointments | No |
| Notifications | Status changes | New requests | No |

### Booking & chat rules
- Students pick a consultant, date, and time (30-minute picker increments; no duration/end time). Times must be in the future, within `BOOKING_WINDOW_DAYS` (default 60), and outside the consultant's blocked days/ranges or existing active bookings.
- New appointments start `pending`; the consultant confirms or rejects/declines. Students or consultants can cancel active appointments; consultants can mark confirmed visits `completed`. Status changes create notifications.
- Consultants can mark a whole day or a time range unavailable. Blocking time that overlaps active appointments automatically cancels those appointments and notifies the affected students.
- Chat is attached to an appointment and strictly limited to its student and assigned consultant. It opens once `confirmed`; `completed` and `cancelled` threads remain readable but read-only. History is retained.
- `USE_TZ = True` with a single configured campus timezone (`DJANGO_TIME_ZONE`, default `Asia/Manila`). The frontend sends timestamps with `VITE_CAMPUS_UTC_OFFSET` (`+08:00`) and displays them in `VITE_DISPLAY_TIMEZONE`.

## Local setup

Requires Python 3.11+ and Node.js 20+.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py create_admin
python manage.py runserver 127.0.0.1:8000
```

`create_admin` prompts for the password (it is never taken as a command line option). Pass `--username` and `--email` if you want other values, and `--reset` to change an existing admin's password. Sign in with this admin account, then create consultant accounts from **Dashboard → Create Account**. Students self-register at `/register`.

Optional environment variables are documented in `backend/.env.example` (`DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_TIME_ZONE`, `CORS_ALLOWED_ORIGINS`, `BOOKING_WINDOW_DAYS`, production database settings).

### 2. Frontend

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to `http://127.0.0.1:8000`, so no extra CORS setup is needed for local dev. `frontend/.env.example` documents optional display timezone and API base URL overrides.

### 3. Verify

```powershell
cd backend
python manage.py test
```
```powershell
cd frontend
npm run build
```

## API overview (`/api/v1/`)

- **Auth:** `POST /auth/token/`, `POST /auth/token/refresh/`, `POST /auth/logout/`, `GET/PATCH /auth/me/`, `POST /auth/register/`, `POST /auth/change-password/`, `GET /consultants/`
- **Admin:** `GET/POST /admin/accounts/`, `GET/PATCH/DELETE /admin/accounts/{id}/` (DELETE soft-deactivates; self-demotion/deactivation and removing the last active admin are blocked)
- **Appointments:** `GET /appointments/availability/`, `GET/POST /appointments/`, `POST /appointments/{id}/{confirm|reject|cancel|complete}/`, `GET /appointments/notifications/`, `PATCH /appointments/notifications/{id}/read/`, `GET/POST /appointments/unavailability/`, `DELETE /appointments/unavailability/{id}/`
- **Chat:** `GET/POST /appointments/{id}/messages/`, `POST /appointments/{id}/messages/read/`

## Production notes

- Set `DJANGO_SETTINGS_MODULE=config.settings.prod`, a strong `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, and `CORS_ALLOWED_ORIGINS`.
- Run `python manage.py collectstatic` (WhiteNoise serves static files) and `python manage.py migrate`.
- Serve via WSGI (e.g. `waitress-serve --port=8000 config.wsgi:application`) behind HTTPS.
- Build the frontend with `npm run build` and serve `frontend/dist` from your web server or static host, pointing `VITE_API_BASE_URL` at the backend origin.
- SQLite is the default database; `config.settings.prod` supports an external database via `DATABASE_ENGINE` / `DATABASE_*` environment variables.
- Not included in v1: email/SMS delivery, file attachments, background workers, analytics, PDF exports.

### PythonAnywhere (backend) + Netlify (frontend)

1. **Netlify (frontend)**: base `frontend`, build `npm run build`, publish `dist`. Add env vars `VITE_API_BASE_URL=https://<username>.pythonanywhere.com`, `VITE_DISPLAY_TIMEZONE=Asia/Manila`, `VITE_CAMPUS_UTC_OFFSET=+08:00`. SPA routing is handled by `frontend/public/_redirects`.
2. **PythonAnywhere (backend)**: clone the repo, create a virtualenv, and `pip install -r backend/requirements.txt`.
3. Copy `backend/.env.pythonanywhere.example` to `backend/.env` and fill in real values (especially `DJANGO_SECRET_KEY`, your PythonAnywhere domain, and the Netlify origin).
4. In the PythonAnywhere Web tab, use a manual-config Python web app and replace its WSGI config with the template in `backend/deploy_pythonanywhere_wsgi.py` (update username/path).
5. Run in a PythonAnywhere Bash console from `backend/`:
   ```bash
   python manage.py migrate
   python manage.py collectstatic --noinput
   python manage.py create_admin
   ```
6. Set the PythonAnywhere static files mapping if you want PA to serve `/static/` directly: URL `/static/` -> `/home/<username>/DLL-CareSpace/backend/staticfiles/`. (WhiteNoise also works.)
7. Reload the PythonAnywhere web app, then confirm `https://<username>.pythonanywhere.com/api/v1/consultants/` responds and the Netlify site can sign in/book/chat.

## UI reference

The public layout is adapted from `958209135_1226816666969568_2872019328543693486_n.jpg` ("Mindful Balance"), with a calming soft blue/teal, sage, and warm cream palette.

The interface is responsive across desktop, tablet, and mobile. A slide-out hamburger menu (`frontend/src/components/MobileMenu.jsx`) replaces the desktop navigation and user controls at `<= 1024px` (tablet/mobile only). At `<= 760px`, wide admin tables become stacked label/value cards using `data-label` attributes instead of horizontal scrolling. All styling uses CSS Modules; `frontend/src/styles/global.css` contains tokens and resets only.

## Copyright

© 2026 KevinArchive1. All rights reserved.

Created and owned by KevinArchive1. See [LICENSE](LICENSE) for the full terms.
