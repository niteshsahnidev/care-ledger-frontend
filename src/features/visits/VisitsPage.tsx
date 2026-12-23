import React, { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import {
  CalendarClock,
  Download,
  History,
  Loader2,
  MessageSquarePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/api/client'
import { Combobox } from '@/components/shared/Combobox'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDrawer } from '@/components/shared/FormDrawer'
import { PermissionGate } from '@/components/shared/PermissionGate'
import { EmptyState, ErrorState, PageHeader, PaginationBar, TableSkeleton } from '@/components/shared/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import {
  VISIT_STATUS_BADGE,
  VISIT_STATUS_LABELS,
  VISIT_STATUS_OPTIONS,
  VISIT_TYPE_LABELS,
  VISIT_TYPE_OPTIONS,
} from '@/lib/constants'
import type { ApiResponse, VisitDetail, VisitEventItem, VisitItem, VisitStatus, VisitType } from '@/types'

interface CreateVisitForm {
  patientId: string
  clinicianId: string
  visitType: VisitType
  date: string
  startTime: string
  endTime: string
  location: string
  reason: string
}

const getInitialForm = (): CreateVisitForm => ({
  patientId: '',
  clinicianId: '',
  visitType: 'follow_up',
  date: format(new Date(), 'yyyy-MM-dd'),
  startTime: '09:00',
  endTime: '09:30',
  location: '',
  reason: '',
})

function describeVisitEvent(ev: VisitEventItem): string {
  const next = ev.newValues
  const prev = ev.previousValues
  switch (ev.eventType) {
    case 'created':
      return 'Visit scheduled'
    case 'status_changed': {
      const from = typeof prev?.status === 'string' ? VISIT_STATUS_LABELS[prev.status as VisitStatus] ?? prev.status : null
      const to = typeof next?.status === 'string' ? VISIT_STATUS_LABELS[next.status as VisitStatus] ?? next.status : null
      if (from && to) return `Status changed from ${from} to ${to}`
      if (to) return `Status set to ${to}`
      return 'Status updated'
    }
    case 'rescheduled':
      return 'Visit time updated'
    case 'reassigned':
      return 'Clinician reassigned'
    case 'note_added':
      return 'Note added'
    case 'deleted':
      return 'Visit removed'
    default:
      return 'Visit details updated'
  }
}

const STATUS_DOT_COLORS: Record<VisitStatus, string> = {
  scheduled: 'bg-sky-500',
  checked_in: 'bg-amber-500',
  in_progress: 'bg-teal-600',
  completed: 'bg-emerald-600',
  cancelled: 'bg-slate-400',
  no_show: 'bg-rose-500',
}

export function VisitsPage() {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [clinicianFilter, setClinicianFilter] = useState<string>('all')

  const [createOpen, setCreateOpen] = useState(() => searchParams.get('new') === '1')
  const [form, setForm] = useState<CreateVisitForm>(getInitialForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [patientSearch, setPatientSearch] = useState('')
  const debouncedPatientSearch = useDebouncedValue(patientSearch, 300)
  const [clinicianSearch, setClinicianSearch] = useState('')
  const debouncedClinicianSearch = useDebouncedValue(clinicianSearch, 300)

  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(searchParams.get('visitId'))
  const [noteBody, setNoteBody] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<VisitItem | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{ id: string; status: VisitStatus } | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || typeFilter !== 'all' || clinicianFilter !== 'all')

  const visitsQuery = useQuery({
    queryKey: ['visits', { page, search: debouncedSearch, statusFilter, typeFilter, clinicianFilter }],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, pageSize: 15 }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (statusFilter !== 'all') params.status = statusFilter
      if (typeFilter !== 'all') params.visitType = typeFilter
      if (clinicianFilter !== 'all') params.clinicianId = clinicianFilter
      const res = await api.get<ApiResponse<VisitItem[]>>('/visits', { params, signal })
      return res.data
    },
  })

  const patientOptionsQuery = useQuery({
    queryKey: ['patient-options', debouncedPatientSearch],
    queryFn: async ({ signal }) => {
      const res = await api.get<ApiResponse<Array<{ id: string; mrn: string; fullName: string }>>>(
        '/patients/options',
        { params: debouncedPatientSearch.trim() ? { search: debouncedPatientSearch.trim() } : undefined, signal }
      )
      return res.data.data
    },
    enabled: createOpen,
  })

  const clinicianOptionsQuery = useQuery({
    queryKey: ['clinician-options', debouncedClinicianSearch],
    queryFn: async ({ signal }) => {
      const res = await api.get<
        ApiResponse<Array<{ id: string; employeeCode: string; fullName: string; specialty: string }>>
      >('/clinicians/options', {
        params: debouncedClinicianSearch.trim() ? { search: debouncedClinicianSearch.trim() } : undefined,
        signal,
      })
      return res.data.data
    },
  })

  const detailQuery = useQuery({
    queryKey: ['visit-detail', selectedVisitId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<VisitDetail>>(`/visits/${selectedVisitId}`)
      return res.data.data
    },
    enabled: Boolean(selectedVisitId),
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      const scheduledStart = new Date(`${form.date}T${form.startTime}:00`).toISOString()
      const scheduledEnd = new Date(`${form.date}T${form.endTime}:00`).toISOString()
      await api.post('/visits', {
        patientId: form.patientId,
        clinicianId: form.clinicianId,
        visitType: form.visitType,
        scheduledStart,
        scheduledEnd,
        location: form.location.trim() || null,
        reason: form.reason.trim() || null,
      })
    },
    onSuccess: () => {
      toast.success('Visit scheduled')
      setCreateOpen(false)
      setForm(getInitialForm())
      void qc.invalidateQueries({ queryKey: ['visits'] })
      void qc.invalidateQueries({ queryKey: ['metrics-summary'] })
    },
    onError: (err) => setFormError(extractErrorMessage(err)),
  })

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VisitStatus }) => {
      await api.post(`/visits/${id}/status`, { status })
      return status
    },
    onSuccess: (nextStatus) => {
      toast.success(`Status updated to ${VISIT_STATUS_LABELS[nextStatus]}`)
      setPendingStatusChange(null)
      void qc.invalidateQueries({ queryKey: ['visits'] })
      void qc.invalidateQueries({ queryKey: ['visit-detail', selectedVisitId] })
      void qc.invalidateQueries({ queryKey: ['metrics-summary'] })
    },
    onError: (err) => {
      setPendingStatusChange(null)
      toast.error(extractErrorMessage(err))
    },
  })

  const handleStatusSelect = (visitId: string, currentStatus: VisitStatus, nextStatus: VisitStatus) => {
    if (nextStatus === currentStatus || statusMutation.isPending) return
    if (nextStatus === 'cancelled' || nextStatus === 'no_show') {
      setPendingStatusChange({ id: visitId, status: nextStatus })
      return
    }
    statusMutation.mutate({ id: visitId, status: nextStatus })
  }

  const noteMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      await api.post(`/visits/${id}/notes`, { body, isInternal: true })
    },
    onSuccess: () => {
      toast.success('Note added')
      setNoteBody('')
      void qc.invalidateQueries({ queryKey: ['visit-detail', selectedVisitId] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/visits/${id}`)
    },
    onSuccess: () => {
      toast.success('Visit removed')
      if (selectedVisitId === deleteTarget?.id) {
        setSelectedVisitId(null)
      }
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['visits'] })
      void qc.invalidateQueries({ queryKey: ['metrics-summary'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const handleExport = async () => {
    setExporting(true)
    try {
      const params: Record<string, string> = {}
      if (search.trim()) params.search = search.trim()
      if (statusFilter !== 'all') params.status = statusFilter
      if (typeFilter !== 'all') params.visitType = typeFilter
      if (clinicianFilter !== 'all') params.clinicianId = clinicianFilter
      const res = await api.get('/visits/export', { params, responseType: 'blob' })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `careledger-visits-${format(new Date(), 'yyyy-MM-dd')}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Export downloaded')
    } catch (err) {
      toast.error(extractErrorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setTypeFilter('all')
    setClinicianFilter('all')
    setPage(1)
  }

  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    if (!form.patientId) {
      setFormError('Select a patient.')
      return
    }
    if (!form.clinicianId) {
      setFormError('Select a clinician.')
      return
    }
    if (!form.date || !form.startTime || !form.endTime) {
      setFormError('Choose a date, start time, and end time.')
      return
    }
    if (form.endTime <= form.startTime) {
      setFormError('End time must be after start time.')
      return
    }
    createMutation.mutate()
  }

  const rows = visitsQuery.data?.data ?? []
  const meta = visitsQuery.data?.meta
  const clinicianOptions = (clinicianOptionsQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.fullName,
    sublabel: `${c.specialty} · ${c.employeeCode}`,
  }))
  const patientOptions = (patientOptionsQuery.data ?? []).map((p) => ({
    value: p.id,
    label: p.fullName,
    sublabel: p.mrn,
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visits"
        description="Schedule appointments, track progress, and add visit notes."
        actions={
          <>
            <PermissionGate permission="visits:export">
              <Button variant="outline" onClick={() => void handleExport()} disabled={exporting}>
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {exporting ? 'Exporting…' : 'Export CSV'}
              </Button>
            </PermissionGate>
            <PermissionGate permission="visits:add">
              <Button
                onClick={() => {
                  setForm(getInitialForm())
                  setFormError(null)
                  setCreateOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Schedule visit
              </Button>
            </PermissionGate>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search visit ID, patient, MRN, or clinician"
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {VISIT_STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={typeFilter}
          onValueChange={(v) => {
            setTypeFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {VISIT_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={clinicianFilter}
          onValueChange={(v) => {
            setClinicianFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="All clinicians" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All clinicians</SelectItem>
            {(clinicianOptionsQuery.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.fullName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {hasFilters ? (
        <div className="flex justify-end -mt-3">
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : null}

      {visitsQuery.isLoading ? (
        <TableSkeleton rows={7} columns={7} />
      ) : visitsQuery.isError ? (
        <ErrorState
          message={extractErrorMessage(visitsQuery.error)}
          onRetry={() => void visitsQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No visits match your filters"
            description="Try a different search term or reset your filters."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<CalendarClock className="h-5 w-5" />}
            title="No visits scheduled yet"
            description="No visits have been scheduled yet."
            action={
              <PermissionGate permission="visits:add">
                <Button
                  onClick={() => {
                    setForm(getInitialForm())
                    setFormError(null)
                    setCreateOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Schedule visit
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
                  <TableHead>Visit ID</TableHead>
                  <TableHead>Date & time</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Clinician</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((v) => (
                  <TableRow
                    key={v.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedVisitId(v.id)}
                  >
                    <TableCell className="font-mono text-xs font-medium text-primary tabular-nums whitespace-nowrap">
                      {v.visitCode}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                      <div className="text-foreground font-medium">
                        {format(new Date(v.scheduledStart), 'MMM d, yyyy')}
                      </div>
                      <div>
                        {format(new Date(v.scheduledStart), 'HH:mm')} – {format(new Date(v.scheduledEnd), 'HH:mm')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{v.patient?.fullName ?? '—'}</div>
                      <div className="text-xs text-muted-foreground font-mono">{v.patient?.mrn ?? ''}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{v.clinician?.fullName ?? '—'}</div>
                      <div className="text-xs text-muted-foreground">{v.clinician?.specialty ?? ''}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {VISIT_TYPE_LABELS[v.visitType]}
                    </TableCell>
                    <TableCell>
                      <Badge variant={VISIT_STATUS_BADGE[v.status]}>
                        {VISIT_STATUS_LABELS[v.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {v.durationMinutes !== null ? `${v.durationMinutes} min` : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {meta ? <PaginationBar meta={meta} onPageChange={setPage} /> : null}
        </div>
      )}

      {/* Schedule Visit Drawer */}
      <FormDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Schedule visit"
        description="Assign a patient, clinician, and time slot."
        submitLabel="Schedule visit"
        isSubmitting={createMutation.isPending}
        error={formError}
        onSubmit={handleCreateSubmit}
        size="lg"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Patient</Label>
            <Combobox
              value={form.patientId}
              onChange={(val) => setForm({ ...form, patientId: val })}
              options={patientOptions}
              placeholder="Choose a patient"
              searchPlaceholder="Search by name or MRN"
              emptyMessage="No active patients found."
              isLoading={patientOptionsQuery.isLoading}
              onSearchChange={setPatientSearch}
              disabled={createMutation.isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Clinician</Label>
            <Combobox
              value={form.clinicianId}
              onChange={(val) => setForm({ ...form, clinicianId: val })}
              options={clinicianOptions}
              placeholder="Choose a clinician"
              searchPlaceholder="Search by name or specialty"
              emptyMessage="No active clinicians found."
              isLoading={clinicianOptionsQuery.isLoading}
              onSearchChange={setClinicianSearch}
              disabled={createMutation.isPending}
            />
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <p className="text-xs font-medium text-muted-foreground">Schedule</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Visit type</Label>
              <Select
                value={form.visitType}
                onValueChange={(val) => setForm({ ...form, visitType: val as VisitType })}
                disabled={createMutation.isPending}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VISIT_TYPE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-date">Date</Label>
              <Input
                id="v-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                disabled={createMutation.isPending}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="v-start">Start time</Label>
              <Input
                id="v-start"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                disabled={createMutation.isPending}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-end">End time</Label>
              <Input
                id="v-end"
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                disabled={createMutation.isPending}
                required
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <p className="text-xs font-medium text-muted-foreground">Details</p>
          <div className="space-y-1.5">
            <Label htmlFor="v-location">Location</Label>
            <Input
              id="v-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Room 204 or video link"
              disabled={createMutation.isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="v-reason">Reason for visit</Label>
            <Textarea
              id="v-reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Add any visit notes"
              disabled={createMutation.isPending}
            />
          </div>
        </div>
      </FormDrawer>

      {/* Structured Visit Detail Drawer */}
      <Sheet open={Boolean(selectedVisitId)} onOpenChange={(open) => (!open ? setSelectedVisitId(null) : undefined)}>
        <SheetContent className="max-w-xl">
          {detailQuery.isLoading ? (
            <>
              <SheetHeader>
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-4 w-48 mt-1" />
              </SheetHeader>
              <SheetBody className="space-y-4">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-40 w-full rounded-lg" />
              </SheetBody>
            </>
          ) : detailQuery.isError ? (
            <>
              <SheetHeader>
                <SheetTitle>Visit details</SheetTitle>
              </SheetHeader>
              <SheetBody>
                <ErrorState
                  message={extractErrorMessage(detailQuery.error)}
                  onRetry={() => void detailQuery.refetch()}
                />
              </SheetBody>
            </>
          ) : detailQuery.data ? (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {detailQuery.data.visitCode}
                  </span>
                  <Badge variant={VISIT_STATUS_BADGE[detailQuery.data.status]}>
                    {VISIT_STATUS_LABELS[detailQuery.data.status]}
                  </Badge>
                </div>
                <SheetTitle>{detailQuery.data.patient?.fullName ?? 'Visit details'}</SheetTitle>
                <SheetDescription>
                  {VISIT_TYPE_LABELS[detailQuery.data.visitType]} ·{' '}
                  {format(new Date(detailQuery.data.scheduledStart), 'MMM d, yyyy · HH:mm')} –{' '}
                  {format(new Date(detailQuery.data.scheduledEnd), 'HH:mm')}
                </SheetDescription>
              </SheetHeader>

              <SheetBody className="space-y-5">
                <PermissionGate permission="visits:edit">
                  {detailQuery.data.allowedNextStatuses.length > 0 ? (
                    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-slate-50/75 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-muted-foreground">Status</p>
                        <p className="text-xs text-foreground">
                          {statusMutation.isPending && statusMutation.variables
                            ? `Updating to ${VISIT_STATUS_LABELS[statusMutation.variables.status]}…`
                            : `Currently ${VISIT_STATUS_LABELS[detailQuery.data.status].toLowerCase()}`}
                        </p>
                      </div>
                      <div className="w-full sm:w-52">
                        <Select
                          value={detailQuery.data.status}
                          disabled={statusMutation.isPending}
                          onValueChange={(val) =>
                            handleStatusSelect(
                              detailQuery.data!.id,
                              detailQuery.data!.status,
                              val as VisitStatus
                            )
                          }
                        >
                          <SelectTrigger className="bg-card">
                            {statusMutation.isPending ? (
                              <span className="flex items-center gap-2 text-muted-foreground">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                Updating…
                              </span>
                            ) : (
                              <span className="flex items-center gap-2">
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${STATUS_DOT_COLORS[detailQuery.data.status]}`}
                                />
                                <span>{VISIT_STATUS_LABELS[detailQuery.data.status]}</span>
                              </span>
                            )}
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={detailQuery.data.status} disabled>
                              <span className="flex items-center gap-2">
                                <span
                                  className={`h-2 w-2 rounded-full ${STATUS_DOT_COLORS[detailQuery.data.status]}`}
                                />
                                {VISIT_STATUS_LABELS[detailQuery.data.status]} (current)
                              </span>
                            </SelectItem>
                            {detailQuery.data.allowedNextStatuses.map((nextStatus) => (
                              <SelectItem key={nextStatus} value={nextStatus}>
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`h-2 w-2 rounded-full ${STATUS_DOT_COLORS[nextStatus]}`}
                                  />
                                  {VISIT_STATUS_LABELS[nextStatus]}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ) : null}
                </PermissionGate>

                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div className="rounded-lg border border-border p-3.5">
                    <p className="text-xs text-muted-foreground">Patient</p>
                    <p className="mt-1 font-medium text-foreground">{detailQuery.data.patient?.fullName ?? '—'}</p>
                    {detailQuery.data.patient?.mrn ? (
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">{detailQuery.data.patient.mrn}</p>
                    ) : null}
                  </div>
                  <div className="rounded-lg border border-border p-3.5">
                    <p className="text-xs text-muted-foreground">Clinician</p>
                    <p className="mt-1 font-medium text-foreground">{detailQuery.data.clinician?.fullName ?? '—'}</p>
                    {detailQuery.data.clinician?.specialty ? (
                      <p className="text-xs text-muted-foreground mt-0.5">{detailQuery.data.clinician.specialty}</p>
                    ) : null}
                  </div>
                </div>

                {detailQuery.data.location || detailQuery.data.reason ? (
                  <div className="space-y-3 rounded-lg border border-border p-3.5 text-sm">
                    {detailQuery.data.location ? (
                      <div>
                        <p className="text-xs text-muted-foreground">Location</p>
                        <p className="mt-0.5 text-foreground">{detailQuery.data.location}</p>
                      </div>
                    ) : null}
                    {detailQuery.data.reason ? (
                      <div>
                        <p className="text-xs text-muted-foreground">Reason</p>
                        <p className="mt-0.5 text-foreground leading-relaxed">{detailQuery.data.reason}</p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <Tabs defaultValue="notes">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="notes">Notes ({detailQuery.data.notes.length})</TabsTrigger>
                    <TabsTrigger value="history">
                      <History className="mr-1.5 h-3.5 w-3.5" />
                      History ({detailQuery.data.events.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="notes" className="space-y-4">
                    <PermissionGate permission="visits:edit">
                      <form
                        className="space-y-2.5"
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (!noteBody.trim()) return
                          noteMutation.mutate({ id: detailQuery.data!.id, body: noteBody.trim() })
                        }}
                      >
                        <Textarea
                          placeholder="Add a note for this visit"
                          value={noteBody}
                          onChange={(e) => setNoteBody(e.target.value)}
                          disabled={noteMutation.isPending}
                        />
                        <div className="flex justify-end">
                          <Button type="submit" size="sm" disabled={noteMutation.isPending || !noteBody.trim()}>
                            {noteMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <MessageSquarePlus className="h-4 w-4" />
                            )}
                            Save note
                          </Button>
                        </div>
                      </form>
                    </PermissionGate>

                    {detailQuery.data.notes.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">No notes yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {detailQuery.data.notes.map((n) => (
                          <div key={n.id} className="rounded-lg border border-border bg-card p-3.5 text-sm">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">{n.author?.fullName ?? 'Staff member'}</span>
                              <span className="tabular-nums">{format(new Date(n.createdAt), 'MMM d, HH:mm')}</span>
                            </div>
                            <p className="mt-1.5 text-slate-700 whitespace-pre-wrap leading-relaxed">{n.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="history">
                    {detailQuery.data.events.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
                    ) : (
                      <div className="space-y-4 border-l border-border pl-4 ml-1.5 mt-2">
                        {detailQuery.data.events.map((ev) => (
                          <div key={ev.id} className="relative text-sm">
                            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary ring-4 ring-card" />
                            <div className="flex items-start justify-between gap-3">
                              <p className="font-medium text-foreground">{describeVisitEvent(ev)}</p>
                              <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                                {format(new Date(ev.createdAt), 'MMM d, HH:mm')}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {ev.actor?.fullName ?? 'System'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </SheetBody>

              <SheetFooter className="sm:justify-between">
                <PermissionGate permission="visits:delete">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setDeleteTarget(detailQuery.data!)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove visit
                  </Button>
                </PermissionGate>
                <Button variant="outline" size="sm" onClick={() => setSelectedVisitId(null)}>
                  Close
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}
        title="Remove visit?"
        description={`Remove visit ${deleteTarget?.visitCode ?? ''} from the schedule? This change will stay recorded in the activity log.`}
        confirmLabel="Remove visit"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        onOpenChange={(open) => (!open && !statusMutation.isPending ? setPendingStatusChange(null) : undefined)}
        title={
          pendingStatusChange?.status === 'cancelled'
            ? 'Cancel this visit?'
            : 'Mark visit as no show?'
        }
        description={
          pendingStatusChange?.status === 'cancelled'
            ? 'This visit will be marked as cancelled and its time slot will open up for other appointments.'
            : 'This visit will be marked as a no show and its time slot will open up for other appointments.'
        }
        confirmLabel={
          pendingStatusChange?.status === 'cancelled'
            ? 'Cancel visit'
            : 'Mark as no show'
        }
        variant="destructive"
        isLoading={statusMutation.isPending}
        onConfirm={() => {
          if (pendingStatusChange) {
            statusMutation.mutate(pendingStatusChange)
          }
        }}
      />
    </div>
  )
}
