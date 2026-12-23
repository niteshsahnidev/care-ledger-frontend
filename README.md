# CareLedger Frontend

React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + shadcn/ui (Radix) web application for CareLedger.

## Prerequisites

- **Node.js** `>= 22.12` (recommended: Node 22 LTS)
- **npm** `>= 10`
- Running CareLedger backend API (see [../backend/README.md](../../backend/README.md))

## Setup & Run Locally

1. **Install dependencies:**
   ```bash
   cd frontend/care-ledger
   npm install
   ```

2. **Create your `.env` file:**
   ```bash
   cp .env.example .env
   ```
   Confirm `VITE_API_BASE_URL` points to your running backend:
   ```env
   VITE_API_BASE_URL=http://localhost:4000/api/v1
   ```
   The app fails fast if `VITE_API_BASE_URL` is not set.

3. **Start the dev server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` and sign in with the Super Admin email and password configured in `backend/.env`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server with HMR |
| `npm run lint` | Run ESLint across `src/` |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

## Project Structure

```text
src/
├── api/           # Axios client with in-memory access token & silent cookie refresh
├── components/
│   ├── layout/    # AppShell (responsive sidebar, mobile drawer, user menu)
│   ├── shared/    # FormDrawer, ConfirmDialog, Combobox, PermissionGate, StateViews
│   └── ui/        # shadcn/ui (Radix) primitives
├── context/       # AuthContext (user, isSuperAdmin, hasPermission)
├── features/
│   ├── auth/      # Login, ForgotPassword, ResetPassword, ChangePasswordDialog
│   ├── dashboard/ # Overview KPIs, charts, overdue queue, clinician workload
│   ├── visits/    # Visit table, filters, schedule drawer, detail sheet, CSV export
│   ├── patients/  # Patient directory & CRUD drawer
│   ├── clinicians/# Clinician directory & CRUD drawer
│   ├── audit/     # Activity log, filters, CSV export
│   ├── users/     # Team member directory, invite/resend cooldown, Super Admin toggle
│   └── roles/     # Roles table & module permission matrix drawer
├── hooks/         # useDebouncedValue
├── lib/           # constants & utilities
└── types/         # Shared API DTO types
```

## Notes

- All selects, searchable pickers, forms, and delete confirmations use shadcn/ui components (`Select`, `Popover` + `Command`, `Sheet`, `AlertDialog`) — no native HTML `<select>` or browser `confirm`/`alert` dialogs.
- Navigation links, routes, and table action columns are gated dynamically by the signed-in user's permissions (`isSuperAdmin` bypasses granular checks).
- Search inputs are debounced (`300ms`) and cancel superseded requests via `AbortSignal`.
