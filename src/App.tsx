import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/context/AuthContext'
import { AppShell } from '@/components/layout/AppShell'
import { ProtectedRoute } from '@/components/shared/PermissionGate'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { LoginPage } from '@/features/auth/LoginPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { VisitsPage } from '@/features/visits/VisitsPage'
import { PatientsPage } from '@/features/patients/PatientsPage'
import { CliniciansPage } from '@/features/clinicians/CliniciansPage'
import { AuditLogPage } from '@/features/audit/AuditLogPage'
import { UsersPage } from '@/features/users/UsersPage'
import { RolesPage } from '@/features/roles/RolesPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
})

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        We couldn&apos;t find that page. It may have been moved or removed.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Back to overview</Link>
      </Button>
    </div>
  )
}

function ProtectedLayout({
  permission,
  children,
}: {
  permission: string
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute permission={permission}>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/"
              element={
                <ProtectedLayout permission="dashboard:view">
                  <DashboardPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/visits"
              element={
                <ProtectedLayout permission="visits:view">
                  <VisitsPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/patients"
              element={
                <ProtectedLayout permission="patients:view">
                  <PatientsPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/clinicians"
              element={
                <ProtectedLayout permission="clinicians:view">
                  <CliniciansPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/audit-log"
              element={
                <ProtectedLayout permission="audit_log:view">
                  <AuditLogPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedLayout permission="users:view">
                  <UsersPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/roles"
              element={
                <ProtectedLayout permission="roles:view">
                  <RolesPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <NotFoundPage />
                  </AppShell>
                </ProtectedRoute>
              }
            />
          </Routes>
          <Toaster richColors position="top-right" closeButton />
        </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  )
}
