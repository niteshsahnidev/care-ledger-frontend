import React, { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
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
import type { ApiResponse, PatientItem } from '@/types'

interface PatientFormState {
  mrn: string
  fullName: string
  dateOfBirth: string
  phone: string
  email: string
  primaryLocation: string
  status: 'active' | 'inactive'
}

const EMPTY_FORM: PatientFormState = {
  mrn: '',
  fullName: '',
  dateOfBirth: '',
  phone: '',
  email: '',
  primaryLocation: '',
  status: 'active',
}

export function PatientsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const showActions = hasPermission('patients:edit') || hasPermission('patients:delete')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<PatientItem | null>(null)
  const [form, setForm] = useState<PatientFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PatientItem | null>(null)

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

  const query = useQuery({
    queryKey: ['patients', { page, search: debouncedSearch, statusFilter }],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, pageSize: 15 }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (statusFilter !== 'all') params.status = statusFilter
      const res = await api.get<ApiResponse<PatientItem[]>>('/patients', { params, signal })
      return res.data
    },
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        mrn: form.mrn.trim(),
        fullName: form.fullName.trim(),
        dateOfBirth: form.dateOfBirth || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        primaryLocation: form.primaryLocation.trim() || null,
        status: form.status,
      }
      if (editing) {
        await api.patch(`/patients/${editing.id}`, payload)
      } else {
        await api.post('/patients', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Patient updated' : 'Patient added')
      setDrawerOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      void qc.invalidateQueries({ queryKey: ['patients'] })
    },
    onError: (err) => setFormError(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/patients/${id}`)
    },
    onSuccess: () => {
      toast.success('Patient removed')
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['patients'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setDrawerOpen(true)
  }

  const openEdit = (patient: PatientItem) => {
    setEditing(patient)
    setForm({
      mrn: patient.mrn,
      fullName: patient.fullName,
      dateOfBirth: patient.dateOfBirth ?? '',
      phone: patient.phone ?? '',
      email: patient.email ?? '',
      primaryLocation: patient.primaryLocation ?? '',
      status: patient.status,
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
    if (!form.mrn.trim() || !form.fullName.trim()) {
      setFormError('Enter both a medical record number and full name.')
      return
    }
    saveMutation.mutate()
  }

  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        description="Maintain contact details and status for everyone you see."
        actions={
          <PermissionGate permission="patients:add">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add patient
            </Button>
          </PermissionGate>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, MRN, phone, or email"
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
            title="No patients match your filters"
            description="Try a different search term or reset your filters."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No patients added yet"
            description="Add a patient record before scheduling their first visit."
            action={
              <PermissionGate permission="patients:add">
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Add patient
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
                  <TableHead>MRN</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  {showActions ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {p.mrn}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{p.fullName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <div className="text-xs leading-relaxed">
                        {p.phone ? <div className="tabular-nums">{p.phone}</div> : null}
                        {p.email ? <div>{p.email}</div> : null}
                        {!p.phone && !p.email ? <span>—</span> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{p.primaryLocation || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === 'active' ? 'success' : 'secondary'}>
                        {p.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    {showActions ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <PermissionGate permission="patients:edit">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label={`Edit ${p.fullName}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </PermissionGate>
                          <PermissionGate permission="patients:delete">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => setDeleteTarget(p)}
                              aria-label={`Remove ${p.fullName}`}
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
        title={editing ? 'Edit patient' : 'Add patient'}
        description={editing ? 'Update details for this patient.' : 'Create a new patient record.'}
        submitLabel={editing ? 'Save changes' : 'Add patient'}
        isSubmitting={saveMutation.isPending}
        error={formError}
        onSubmit={handleSubmit}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="p-mrn">MRN</Label>
              <Input
                id="p-mrn"
                value={form.mrn}
                onChange={(e) => setForm({ ...form, mrn: e.target.value })}
                placeholder="MRN-10042"
                disabled={saveMutation.isPending}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(val) => setForm({ ...form, status: val as 'active' | 'inactive' })}
                disabled={saveMutation.isPending}
              >
                <SelectTrigger id="p-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-name">Full name</Label>
            <Input
              id="p-name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Jane Doe"
              disabled={saveMutation.isPending}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-dob">Date of birth</Label>
            <Input
              id="p-dob"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              disabled={saveMutation.isPending}
            />
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <p className="text-xs font-medium text-muted-foreground">Contact & location</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="p-phone">Phone</Label>
              <Input
                id="p-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 555 0100"
                disabled={saveMutation.isPending}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-email">Email</Label>
              <Input
                id="p-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="jane@example.com"
                disabled={saveMutation.isPending}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-loc">Primary location</Label>
            <Input
              id="p-loc"
              value={form.primaryLocation}
              onChange={(e) => setForm({ ...form, primaryLocation: e.target.value })}
              placeholder="Main Clinic, Wing B"
              disabled={saveMutation.isPending}
            />
          </div>
        </div>
      </FormDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Remove patient?"
        description={`Remove ${deleteTarget?.fullName ?? 'this patient'} (${deleteTarget?.mrn ?? ''}) from your active patient list? Past visits will stay on file.`}
        confirmLabel="Remove patient"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}
