import React, { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDrawer } from '@/components/shared/FormDrawer'
import { PermissionGate } from '@/components/shared/PermissionGate'
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/shared/StateViews'
import { TruncatedText } from '@/components/shared/TruncatedText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { MODULE_LABELS } from '@/lib/constants'
import type { ApiResponse, PermissionItem, RoleItem } from '@/types'

export function RolesPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const canEdit = hasPermission('roles:edit')
  const canDelete = hasPermission('roles:delete')
  const showActions = canEdit || canDelete

  const [search, setSearch] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<RoleItem | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedPermIds, setSelectedPermIds] = useState<string[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RoleItem | null>(null)

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: async ({ signal }) => {
      const res = await api.get<ApiResponse<RoleItem[]>>('/roles', { signal })
      return res.data.data
    },
  })

  const permissionsQuery = useQuery({
    queryKey: ['permissions-catalog'],
    queryFn: async ({ signal }) => {
      const res = await api.get<
        ApiResponse<{ permissions: PermissionItem[]; grouped: Record<string, PermissionItem[]> }>
      >('/roles/permissions', { signal })
      return res.data.data
    },
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        permissionIds: selectedPermIds,
      }
      if (editing) {
        await api.patch(`/roles/${editing.id}`, payload)
      } else {
        await api.post('/roles', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Role updated' : 'Role created')
      setDrawerOpen(false)
      setEditing(null)
      void qc.invalidateQueries({ queryKey: ['roles'] })
      void qc.invalidateQueries({ queryKey: ['role-options'] })
    },
    onError: (err) => setFormError(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/roles/${id}`)
    },
    onSuccess: () => {
      toast.success('Role deleted')
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['roles'] })
      void qc.invalidateQueries({ queryKey: ['role-options'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setSelectedPermIds([])
    setFormError(null)
    setDrawerOpen(true)
  }

  const openEdit = (role: RoleItem) => {
    setEditing(role)
    setName(role.name)
    setDescription(role.description ?? '')
    setSelectedPermIds(role.permissions.map((p) => p.id))
    setFormError(null)
    setDrawerOpen(true)
  }

  const togglePermission = (id: string) => {
    setSelectedPermIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const toggleModuleAll = (perms: PermissionItem[]) => {
    const ids = perms.map((p) => p.id)
    const allSelected = ids.every((id) => selectedPermIds.includes(id))
    if (allSelected) {
      setSelectedPermIds((prev) => prev.filter((id) => !ids.includes(id)))
    } else {
      setSelectedPermIds((prev) => Array.from(new Set([...prev, ...ids])))
    }
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    if (!name.trim()) {
      setFormError('Enter a name for this role.')
      return
    }
    saveMutation.mutate()
  }

  const allRoles = useMemo(
    () => (rolesQuery.data ?? []).filter((r) => !r.isSystem),
    [rolesQuery.data]
  )

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return allRoles
    return allRoles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q)
    )
  }, [allRoles, search])

  const grouped = permissionsQuery.data?.grouped ?? {}

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Choose what each role can view and manage across CareLedger."
        actions={
          <PermissionGate permission="roles:add">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New role
            </Button>
          </PermissionGate>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search roles"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search.trim() ? (
          <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
            Clear search
          </Button>
        ) : null}
      </div>

      {rolesQuery.isLoading ? (
        <TableSkeleton rows={4} columns={showActions ? 5 : 4} />
      ) : rolesQuery.isError ? (
        <ErrorState message={extractErrorMessage(rolesQuery.error)} onRetry={() => void rolesQuery.refetch()} />
      ) : allRoles.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="No roles created yet"
          description="Create a role to control what team members can view and change."
          action={
            <PermissionGate permission="roles:add">
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                New role
              </Button>
            </PermissionGate>
          }
        />
      ) : filteredRoles.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No roles match your search"
          description="Try a different role name or clear your search."
          action={
            <Button variant="outline" onClick={() => setSearch('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Members</TableHead>
                {showActions ? <TableHead className="text-right">Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRoles.map((role) => (
                <TableRow key={role.id}>
                  <TableCell className="font-medium text-foreground whitespace-nowrap">
                    {role.name}
                  </TableCell>
                  <TableCell className="text-muted-foreground max-w-xs">
                    {role.description ? (
                      <TruncatedText className="max-w-[280px]">{role.description}</TruncatedText>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    {role.permissions.length === 0 ? (
                      <span className="text-xs text-muted-foreground">None assigned</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {role.permissions.slice(0, 3).map((perm) => (
                          <Badge key={perm.id} variant="outline" className="text-[11px] font-normal">
                            {perm.label}
                          </Badge>
                        ))}
                        {role.permissions.length > 3 ? (
                          <Badge variant="secondary" className="text-[11px] tabular-nums">
                            +{role.permissions.length - 3} more
                          </Badge>
                        ) : null}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground whitespace-nowrap">
                    {role.userCount}
                  </TableCell>
                  {showActions ? (
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEdit ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(role)}
                            aria-label={`Edit ${role.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        ) : null}
                        {canDelete ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setDeleteTarget(role)}
                            aria-label={`Delete ${role.name}`}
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
      )}

      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editing ? `Edit ${editing.name}` : 'New role'}
        description="Select which areas and actions people with this role can use."
        submitLabel={editing ? 'Save changes' : 'Create role'}
        isSubmitting={saveMutation.isPending}
        error={formError}
        onSubmit={handleSubmit}
        size="xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="r-name">Role name</Label>
            <Input
              id="r-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Front Desk"
              disabled={saveMutation.isPending}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-desc">Description</Label>
            <Textarea
              id="r-desc"
              className="min-h-[72px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe who uses this role"
              disabled={saveMutation.isPending}
            />
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Permissions</p>
            <span className="text-xs text-muted-foreground tabular-nums">
              {selectedPermIds.length} selected
            </span>
          </div>

          {permissionsQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : permissionsQuery.isError ? (
            <ErrorState message={extractErrorMessage(permissionsQuery.error)} />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {Object.entries(grouped).map(([moduleKey, perms]) => {
                const allSelected = perms.every((p) => selectedPermIds.includes(p.id))
                return (
                  <div key={moduleKey} className="p-4 bg-card">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-foreground">
                        {MODULE_LABELS[moduleKey] ?? moduleKey}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-primary"
                        onClick={() => toggleModuleAll(perms)}
                      >
                        {allSelected ? 'Clear all' : 'Select all'}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {perms.map((perm) => (
                        <label
                          key={perm.id}
                          className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-xs font-medium transition-colors cursor-pointer hover:bg-secondary/70 has-[:checked]:border-primary/40 has-[:checked]:bg-accent/70"
                        >
                          <Checkbox
                            checked={selectedPermIds.includes(perm.id)}
                            onCheckedChange={() => togglePermission(perm.id)}
                          />
                          <span className="capitalize">{perm.action}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </FormDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Delete role?"
        description={`Delete the "${deleteTarget?.name ?? ''}" role? You can only delete roles that have no team members assigned.`}
        confirmLabel="Delete role"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}
