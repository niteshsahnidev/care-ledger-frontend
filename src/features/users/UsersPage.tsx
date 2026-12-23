import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Mail, Pencil, Plus, Search, ShieldCheck, Trash2, UserCog } from 'lucide-react'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDrawer } from '@/components/shared/FormDrawer'
import { PermissionGate } from '@/components/shared/PermissionGate'
import { EmptyState, ErrorState, PageHeader, PaginationBar, TableSkeleton } from '@/components/shared/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { ApiResponse, RoleSummary, UserItem } from '@/types'

export function UsersPage() {
  const qc = useQueryClient()
  const { user: currentUser, isSuperAdmin: callerIsSuperAdmin, hasPermission } = useAuth()
  const canEdit = hasPermission('users:edit')
  const canDelete = hasPermission('users:delete')
  const showActions = canEdit || canDelete

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [roleFilter, setRoleFilter] = useState('all')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<UserItem | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [targetIsSuperAdmin, setTargetIsSuperAdmin] = useState(false)
  const [roleId, setRoleId] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<UserItem | null>(null)
  const [resendCooldowns, setResendCooldowns] = useState<Record<string, number>>({})

  const hasActiveCooldown = Object.values(resendCooldowns).some((sec) => sec > 0)

  useEffect(() => {
    if (!hasActiveCooldown) return
    const timer = window.setTimeout(() => {
      setResendCooldowns((prev) => {
        const next: Record<string, number> = {}
        for (const [id, sec] of Object.entries(prev)) {
          if (sec > 1) next[id] = sec - 1
        }
        return next
      })
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [hasActiveCooldown, resendCooldowns])

  const hasFilters = Boolean(search.trim() || roleFilter !== 'all')

  const usersQuery = useQuery({
    queryKey: ['users', { page, search: debouncedSearch, roleFilter }],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, pageSize: 15 }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (roleFilter !== 'all') params.roleId = roleFilter
      const res = await api.get<ApiResponse<UserItem[]>>('/users', { params, signal })
      return res.data
    },
  })

  const rolesQuery = useQuery({
    queryKey: ['role-options'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RoleSummary[]>>('/roles/options')
      return res.data.data.filter((r) => !r.isSystem)
    },
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        const payload: Record<string, unknown> = {
          fullName: fullName.trim(),
          isActive,
        }
        if (callerIsSuperAdmin) {
          payload.isSuperAdmin = targetIsSuperAdmin
          payload.roleId = targetIsSuperAdmin ? null : roleId
        } else {
          payload.roleId = roleId
        }
        await api.patch(`/users/${editing.id}`, payload)
      } else {
        const payload: Record<string, unknown> = {
          fullName: fullName.trim(),
          email: email.trim(),
        }
        if (callerIsSuperAdmin) {
          payload.isSuperAdmin = targetIsSuperAdmin
          payload.roleId = targetIsSuperAdmin ? null : roleId
        } else {
          payload.roleId = roleId
        }
        await api.post('/users', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Changes saved' : 'Invitation sent')
      setDrawerOpen(false)
      setEditing(null)
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['roles'] })
    },
    onError: (err) => setFormError(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`)
    },
    onSuccess: () => {
      toast.success('Member removed')
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['roles'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const resendInviteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post<ApiResponse<{ sent: boolean; cooldownSeconds?: number }>>(
        `/users/${id}/resend-invite`
      )
      return { id, cooldownSeconds: res.data.data.cooldownSeconds ?? 60 }
    },
    onSuccess: ({ id, cooldownSeconds }) => {
      toast.success('Invitation email resent')
      setResendCooldowns((prev) => ({ ...prev, [id]: cooldownSeconds }))
    },
    onError: (err, id) => {
      if (axios.isAxiosError(err) && err.response?.status === 429) {
        const retryAfter = (err.response.data as { error?: { details?: { retryAfterSeconds?: number } } })
          ?.error?.details?.retryAfterSeconds
        if (typeof retryAfter === 'number' && retryAfter > 0) {
          setResendCooldowns((prev) => ({ ...prev, [id]: retryAfter }))
        }
      }
      toast.error(extractErrorMessage(err))
    },
  })

  const openCreate = () => {
    setEditing(null)
    setFullName('')
    setEmail('')
    setTargetIsSuperAdmin(false)
    setRoleId('')
    setIsActive(true)
    setFormError(null)
    setDrawerOpen(true)
  }

  const openEdit = (u: UserItem) => {
    setEditing(u)
    setFullName(u.fullName)
    setEmail(u.email)
    setTargetIsSuperAdmin(u.isSuperAdmin)
    setRoleId(u.isSuperAdmin ? '' : (u.role?.id ?? ''))
    setIsActive(u.isActive)
    setFormError(null)
    setDrawerOpen(true)
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    if (!fullName.trim() || (!editing && !email.trim())) {
      setFormError('Enter a name and email address.')
      return
    }
    if (!targetIsSuperAdmin && !roleId) {
      setFormError('Select a role for this person.')
      return
    }
    saveMutation.mutate()
  }

  const clearFilters = () => {
    setSearch('')
    setRoleFilter('all')
    setPage(1)
  }

  const rows = usersQuery.data?.data ?? []
  const meta = usersQuery.data?.meta
  const roles = rolesQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Members"
        description="Invite staff and manage who has access to CareLedger."
        actions={
          <PermissionGate permission="users:add">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Invite member
            </Button>
          </PermissionGate>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or email"
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            value={roleFilter}
            onValueChange={(v) => {
              setRoleFilter(v)
              setPage(1)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              {roles.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {usersQuery.isLoading ? (
        <TableSkeleton rows={5} columns={showActions ? 5 : 4} />
      ) : usersQuery.isError ? (
        <ErrorState message={extractErrorMessage(usersQuery.error)} onRetry={() => void usersQuery.refetch()} />
      ) : rows.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No team members match your filters"
            description="Try a different name, email, or role."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<UserCog className="h-5 w-5" />}
            title="No team members yet"
            description="Invite colleagues to give them access to CareLedger."
            action={
              <PermissionGate permission="users:add">
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Invite member
                </Button>
              </PermissionGate>
            }
          />
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  {showActions ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">{u.fullName}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell>
                      {u.isSuperAdmin ? (
                        <Badge variant="default" className="gap-1">
                          <ShieldCheck className="h-3 w-3" />
                          Super Admin
                        </Badge>
                      ) : (
                        <Badge variant="outline">{u.role?.name ?? 'Unassigned'}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? 'success' : 'secondary'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {u.lastLoginAt ? format(new Date(u.lastLoginAt), 'MMM d, yyyy · HH:mm') : 'Invited'}
                    </TableCell>
                    {showActions ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && !u.lastLoginAt && u.isActive ? (
                            resendCooldowns[u.id] ? (
                              <span className="px-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                                {resendCooldowns[u.id]}s
                              </span>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={resendInviteMutation.isPending}
                                onClick={() => resendInviteMutation.mutate(u.id)}
                                aria-label={`Resend invitation to ${u.fullName}`}
                                title="Resend invitation"
                              >
                                <Mail className="h-4 w-4 text-primary" />
                              </Button>
                            )
                          ) : null}
                          {canEdit ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(u)}
                              aria-label={`Edit ${u.fullName}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {canDelete && u.id !== currentUser?.id ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => setDeleteTarget(u)}
                              aria-label={`Remove ${u.fullName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {meta ? <PaginationBar meta={meta} onPageChange={setPage} /> : null}
        </div>
      )}

      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editing ? 'Edit team member' : 'Invite team member'}
        description={
          editing
            ? 'Update profile details and access.'
            : 'We will email a link so they can set their password and sign in.'
        }
        submitLabel={editing ? 'Save changes' : 'Send invitation'}
        isSubmitting={saveMutation.isPending}
        error={formError}
        onSubmit={handleSubmit}
        size="md"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="u-name">Full name</Label>
            <Input
              id="u-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jordan Taylor"
              disabled={saveMutation.isPending}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="u-email">Work email</Label>
            <Input
              id="u-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jordan@clinic.org"
              disabled={Boolean(editing) || saveMutation.isPending}
              required
            />
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <p className="text-xs font-medium text-muted-foreground">Access</p>

          {callerIsSuperAdmin ? (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-slate-50/70 p-3.5">
              <div>
                <p className="text-sm font-medium text-foreground">Super Admin</p>
                <p className="text-xs text-muted-foreground">
                  Can view and manage everything in CareLedger.
                </p>
              </div>
              <Switch
                checked={targetIsSuperAdmin}
                disabled={saveMutation.isPending || editing?.id === currentUser?.id}
                onCheckedChange={(checked) => {
                  setTargetIsSuperAdmin(checked)
                  if (checked) {
                    setRoleId('')
                  }
                }}
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="u-role">Role</Label>
            <Select
              value={targetIsSuperAdmin ? '' : roleId}
              onValueChange={setRoleId}
              disabled={targetIsSuperAdmin || saveMutation.isPending}
            >
              <SelectTrigger id="u-role">
                <SelectValue
                  placeholder={
                    targetIsSuperAdmin
                      ? 'Full administrator access'
                      : 'Select a role'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {editing && editing.id !== currentUser?.id ? (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3.5">
              <div>
                <p className="text-sm font-medium text-foreground">Account active</p>
                <p className="text-xs text-muted-foreground">Turn off to revoke sign-in access.</p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} disabled={saveMutation.isPending} />
            </div>
          ) : null}
        </div>
      </FormDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Remove team member?"
        description={`Remove ${deleteTarget?.fullName ?? 'this member'} (${deleteTarget?.email ?? ''})? They will immediately lose access to CareLedger.`}
        confirmLabel="Remove member"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}
