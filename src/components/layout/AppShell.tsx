import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  ChevronsUpDown,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { TruncatedText } from '@/components/shared/TruncatedText'
import { BrandMark } from '@/features/auth/AuthLayout'
import { ChangePasswordDialog } from '@/features/auth/ChangePasswordDialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  permission: string
  group: 'workspace' | 'admin'
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, permission: 'dashboard:view', group: 'workspace' },
  { to: '/visits', label: 'Visits', icon: CalendarClock, permission: 'visits:view', group: 'workspace' },
  { to: '/patients', label: 'Patients', icon: Users, permission: 'patients:view', group: 'workspace' },
  { to: '/clinicians', label: 'Clinicians', icon: Stethoscope, permission: 'clinicians:view', group: 'workspace' },
  { to: '/audit-log', label: 'Activity Log', icon: ClipboardList, permission: 'audit_log:view', group: 'admin' },
  { to: '/users', label: 'Team Members', icon: UserCog, permission: 'users:view', group: 'admin' },
  { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, permission: 'roles:view', group: 'admin' },
]

function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { hasPermission } = useAuth()
  const visible = NAV_ITEMS.filter((item) => hasPermission(item.permission))
  const workspace = visible.filter((i) => i.group === 'workspace')
  const admin = visible.filter((i) => i.group === 'admin')

  const renderGroup = (label: string, items: NavItem[]) => {
    if (items.length === 0) return null
    return (
      <div className="space-y-1">
        <p className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">
          {label}
        </p>
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-medium transition-all duration-150 ease-out',
                  isActive
                    ? 'bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-border/90'
                    : 'text-slate-600 hover:bg-slate-200/55 hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-150 ease-out',
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-[0_1px_3px_rgba(15,118,110,0.35)]'
                        : 'bg-slate-200/60 text-slate-500 group-hover:bg-white group-hover:text-slate-700 group-hover:shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    )}
                  >
                    <Icon className="h-[15px] w-[15px] stroke-[1.9]" />
                  </span>
                  <TruncatedText
                    side="right"
                    className="transition-transform duration-150 ease-out group-hover:translate-x-[1px]"
                  >
                    {item.label}
                  </TruncatedText>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    )
  }

  return (
    <nav className="flex flex-col gap-6 px-3 py-5" aria-label="Main navigation">
      {renderGroup('Workspace', workspace)}
      {renderGroup('Administration', admin)}
    </nav>
  )
}

function AccountMenu({
  initials,
  fullName,
  email,
  roleLabel,
  onChangePassword,
  onSignOut,
  side = 'bottom',
  align = 'end',
  trigger,
}: {
  initials: string
  fullName: string
  email: string
  roleLabel: string
  onChangePassword: () => void
  onSignOut: () => void
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  trigger: React.ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={align} sideOffset={8} className="w-56">
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
            {initials}
          </div>
          <div className="min-w-0">
            <TruncatedText as="p" className="text-sm font-medium text-foreground">
              {fullName}
            </TruncatedText>
            <TruncatedText as="p" className="text-xs text-muted-foreground">
              {email}
            </TruncatedText>
            <p className="mt-0.5 text-[11px] font-medium text-primary">{roleLabel}</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onChangePassword}>
          <KeyRound className="h-4 w-4 text-muted-foreground" />
          Change password
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={onSignOut}
          className="text-red-600 focus:bg-red-50 focus:text-red-700"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const activeNav = NAV_ITEMS.find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  )

  const roleLabel = user?.isSuperAdmin ? 'Super Admin' : (user?.role?.name ?? 'Member')

  const initials = (user?.fullName ?? 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-[#f9fafb]">
        <div className="flex h-14 items-center gap-2.5 border-b border-border/80 px-4">
          <BrandMark className="h-7 w-7 text-primary shrink-0" />
          <span className="text-[15px] font-semibold tracking-tight text-foreground">CareLedger</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SidebarLinks />
        </div>

        <div className="border-t border-border/80 p-3">
          <AccountMenu
            initials={initials}
            fullName={user?.fullName ?? ''}
            email={user?.email ?? ''}
            roleLabel={roleLabel}
            side="top"
            align="start"
            onChangePassword={() => setChangePasswordOpen(true)}
            onSignOut={() => void handleLogout()}
            trigger={
              <button
                type="button"
                aria-label="Account menu"
                className="flex w-full items-center gap-2.5 rounded-lg bg-card px-2.5 py-2 text-left ring-1 ring-border/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:bg-secondary/60 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
                  {initials}
                </div>
                <div className="min-w-0 flex-1 leading-tight">
                  <TruncatedText as="p" side="right" className="text-[13px] font-medium text-foreground">
                    {user?.fullName ?? ''}
                  </TruncatedText>
                  <TruncatedText as="p" side="right" className="text-[11.5px] text-muted-foreground">
                    {roleLabel}
                  </TruncatedText>
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            }
          />
        </div>
      </aside>

      {/* Mobile Navigation Sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[260px] bg-[#f9fafb]">
          <SheetHeader className="h-14 justify-center px-4">
            <SheetTitle className="flex items-center gap-2.5 text-[15px]">
              <BrandMark className="h-7 w-7 text-primary shrink-0" />
              CareLedger
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto">
            <SidebarLinks onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="border-t border-border/80 p-3">
            <AccountMenu
              initials={initials}
              fullName={user?.fullName ?? ''}
              email={user?.email ?? ''}
              roleLabel={roleLabel}
              side="top"
              align="start"
              onChangePassword={() => {
                setMobileOpen(false)
                setChangePasswordOpen(true)
              }}
              onSignOut={() => {
                setMobileOpen(false)
                void handleLogout()
              }}
              trigger={
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex w-full items-center gap-2.5 rounded-lg bg-card px-2.5 py-2 text-left ring-1 ring-border/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:bg-secondary/60 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <TruncatedText as="p" className="text-[13px] font-medium text-foreground">
                      {user?.fullName ?? ''}
                    </TruncatedText>
                    <TruncatedText as="p" className="text-[11.5px] text-muted-foreground">
                      {roleLabel}
                    </TruncatedText>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </button>
              }
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-[248px] min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-card/95 backdrop-blur px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden -ml-2"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="truncate text-sm font-medium text-foreground">
              {activeNav?.label ?? 'CareLedger'}
            </span>
          </div>

          <AccountMenu
            initials={initials}
            fullName={user?.fullName ?? ''}
            email={user?.email ?? ''}
            roleLabel={roleLabel}
            onChangePassword={() => setChangePasswordOpen(true)}
            onSignOut={() => void handleLogout()}
            trigger={
              <Button variant="ghost" size="sm" className="flex items-center gap-2 rounded-lg px-2 h-9">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
                  {initials}
                </div>
                <TruncatedText className="hidden sm:block text-[13px] font-medium text-foreground max-w-[160px]">
                  {user?.fullName ?? ''}
                </TruncatedText>
              </Button>
            }
          />
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </div>
  )
}
