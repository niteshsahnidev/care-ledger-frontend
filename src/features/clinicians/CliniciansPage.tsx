import React, { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Stethoscope, Trash2 } from 'lucide-react'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { ApiResponse, ClinicianItem } from '@/types'

interface ClinicianFormState {
  employeeCode: string
  fullName: string
  specialty: string
  department: string
  email: string
  phone: string
  status: 'active' | 'on_leave' | 'inactive'
}

const EMPTY_FORM: ClinicianFormState = {
  employeeCode: '',
  fullName: '',
  specialty: '',
  department: '',
  email: '',
  phone: '',
  status: 'active',
}

export function CliniciansPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const showActions = hasPermission('clinicians:edit') || hasPermission('clinicians:delete')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<ClinicianItem | null>(null)
  const [form, setForm] = useState<ClinicianFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ClinicianItem | null>(null)

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

  const query = useQuery({
    queryKey: ['clinicians', { page, search: debouncedSearch, statusFilter }],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, pageSize: 15 }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (statusFilter !== 'all') params.status = statusFilter
      const res = await api.get<ApiResponse<ClinicianItem[]>>('/clinicians', { params, signal })
      return res.data
    },
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        employeeCode: form.employeeCode.trim(),
        fullName: form.fullName.trim(),
        specialty: form.specialty.trim(),
        department: form.department.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        status: form.status,
      }
      if (editing) {
        await api.patch(`/clinicians/${editing.id}`, payload)
      } else {
        await api.post('/clinicians', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Clinician updated' : 'Clinician added')
      setDrawerOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      void qc.invalidateQueries({ queryKey: ['clinicians'] })
    },
    onError: (err) => setFormError(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/clinicians/${id}`)
    },
    onSuccess: () => {
      toast.success('Clinician removed')
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['clinicians'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setDrawerOpen(true)
  }

  const openEdit = (c: ClinicianItem) => {
    setEditing(c)
    setForm({
      employeeCode: c.employeeCode,
      fullName: c.fullName,
      specialty: c.specialty,
      department: c.department ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      status: c.status,
    })
    setFormError(null)
    setDrawerOpen(true)
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setPage(1)
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    if (!form.employeeCode.trim() || !form.fullName.trim() || !form.specialty.trim()) {
      setFormError('Enter an ID, full name, and specialty.')
      return
    }
    saveMutation.mutate()
  }

  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clinicians"
        description="Manage providers, specialties, and availability."
        actions={
          <PermissionGate permission="clinicians:add">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add clinician
            </Button>
          </PermissionGate>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, ID, specialty, or department"
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val)
              setPage(1)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="on_leave">On leave</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {query.isLoading ? (
        <TableSkeleton rows={6} columns={showActions ? 6 : 5} />
      ) : query.isError ? (
        <ErrorState message={extractErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No clinicians match your filters"
            description="Try a different search term or reset your filters."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Stethoscope className="h-5 w-5" />}
            title="No clinicians added yet"
            description="Add a clinician so visits can be assigned to them."
            action={
              <PermissionGate permission="clinicians:add">
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Add clinician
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
                  <TableHead>ID</TableHead>
                  <TableHead>Clinician</TableHead>
                  <TableHead>Specialty</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  {showActions ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {c.employeeCode}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{c.fullName}</div>
                      {c.email ? <div className="text-xs text-muted-foreground">{c.email}</div> : null}
                    </TableCell>
                    <TableCell className="text-foreground">{c.specialty}</TableCell>
                    <TableCell className="text-muted-foreground">{c.department || '—'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          c.status === 'active'
                            ? 'success'
                            : c.status === 'on_leave'
                              ? 'warning'
                              : 'secondary'
                        }
                      >
                        {c.status === 'active' ? 'Active' : c.status === 'on_leave' ? 'On leave' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    {showActions ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <PermissionGate permission="clinicians:edit">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(c)} aria-label={`Edit ${c.fullName}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </PermissionGate>
                          <PermissionGate permission="clinicians:delete">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => setDeleteTarget(c)}
                              aria-label={`Remove ${c.fullName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </PermissionGate>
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
        title={editing ? 'Edit clinician' : 'Add clinician'}
        description={editing ? 'Update provider details and availability.' : 'Add a clinician to your directory.'}
        submitLabel={editing ? 'Save changes' : 'Add clinician'}
        isSubmitting={saveMutation.isPending}
        error={formError}
        onSubmit={handleSubmit}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-code">Employee ID</Label>
              <Input
                id="c-code"
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                placeholder="CLN-001"
                disabled={saveMutation.isPending}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(val) => setForm({ ...form, status: val as ClinicianFormState['status'] })}
                disabled={saveMutation.isPending}
              >
                <SelectTrigger id="c-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_leave">On leave</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-name">Full name</Label>
            <Input
              id="c-name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Dr. Alex Rivera"
              disabled={saveMutation.isPending}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-spec">Specialty</Label>
              <Input
                id="c-spec"
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                placeholder="Cardiology"
                disabled={saveMutation.isPending}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-dept">Department</Label>
              <Input
                id="c-dept"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Outpatient Care"
                disabled={saveMutation.isPending}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <p className="text-xs font-medium text-muted-foreground">Contact</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-email">Email</Label>
              <Input
                id="c-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="rivera@clinic.org"
                disabled={saveMutation.isPending}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-phone">Phone</Label>
              <Input
                id="c-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 555 0199"
                disabled={saveMutation.isPending}
              />
            </div>
          </div>
        </div>
      </FormDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Remove clinician?"
        description={`Remove ${deleteTarget?.fullName ?? 'this clinician'} (${deleteTarget?.employeeCode ?? ''}) from your active directory? Past visits will stay on file.`}
        confirmLabel="Remove clinician"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}
