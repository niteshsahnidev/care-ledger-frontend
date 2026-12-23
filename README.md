# CareLedger Frontend

Web app built with React 19, TypeScript, Vite, Tailwind CSS, and shadcn/ui.

## Prerequisites

- Node.js `>= 22.12`
- npm `>= 10`
- Running CareLedger backend API

## Setup

```bash
cd frontend/care-ledger
npm install
cp .env.example .env
```

Set the API URL in `.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

Start the dev server:

```bash
npm run dev
```

Open `http://localhost:5173`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run lint` | Run ESLint |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Preview production build |

## Structure

```text
src/
├── api/           # Axios client and token refresh
├── components/
│   ├── layout/    # AppShell (sidebar, top bar, account menu)
│   ├── shared/    # FormDrawer, ConfirmDialog, Combobox, TruncatedText, StateViews
│   └── ui/        # shadcn/ui components
├── context/       # AuthContext
├── features/      # auth, dashboard, visits, patients, clinicians, audit, users, roles
├── hooks/         # useDebouncedValue
├── lib/
└── types/
```
