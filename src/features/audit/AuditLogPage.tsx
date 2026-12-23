import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ClipboardList, Download, Loader2, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/api/client'
import { EmptyState, ErrorState, PageHeader, PaginationBar, TableSkeleton } from '@/components/shared/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { ActivityEntityType, ActivityLogItem, ApiResponse } from '@/types'

const AREA_LABELS: Record<ActivityEntityType, string> = {
  auth: 'Sign-in & Security',
  visit: 'Visits',
  patient: 'Patients',
  clinician: 'Clinicians',
  user: 'Team Members',
  role: 'Roles',
}

const ACTION_LABELS: Record<string, string> = {
  login_success: 'Signed in',
  login_failed: 'Failed sign-in',
  password_changed: 'Password changed',
  password_reset: 'Password reset',
  created: 'Added',
  updated: 'Updated',
  deleted: 'Removed',
  status_changed: 'Status changed',
  rescheduled: 'Rescheduled',
  reassigned: 'Reassigned',
  note_added: 'Note added',
  invited: 'Invited',
  invite_resent: 'Invite resent',
  deactivated: 'Deactivated',
  reactivated: 'Reactivated',
  superadmin_changed: 'Access changed',
}

export function AuditLogPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [entityType, setEntityType] = useState('all')
  const [exporting, setExporting] = useState(false)

  const hasFilters = Boolean(search.trim() || entityType !== 'all')

  const query = useQuery({
    queryKey: ['audit-log', { page, search: debouncedSearch, entityType }],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, pageSize: 20 }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (entityType !== 'all') params.entityType = entityType
      const res = await api.get<ApiResponse<ActivityLogItem[]>>('/audit', { params, signal })
      return res.data
    },
  })

  const handleExport = async () => {
    setExporting(true)
    try {
      const params: Record<string, string> = {}
      if (search.trim()) params.search = search.trim()
      if (entityType !== 'all') params.entityType = entityType
      const res = await api.get('/audit/export', { params, responseType: 'blob' })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `careledger-activity-${format(new Date(), 'yyyy-MM-dd')}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Activity log exported')
    } catch (err) {
      toast.error(extractErrorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setEntityType('all')
    setPage(1)
  }

  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="History of sign-ins, visits, patient and clinician updates, and access changes."
        actions={
          <Button variant="outline" onClick={() => void handleExport()} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by record ID, summary, or person"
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
            value={entityType}
            onValueChange={(v) => {
              setEntityType(v)
              setPage(1)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All areas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All areas</SelectItem>
              {Object.entries(AREA_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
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

      {query.isLoading ? (
        <TableSkeleton rows={8} columns={5} />
      ) : query.isError ? (
        <ErrorState message={extractErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No activity matches your filters"
            description="Try a different search term or choose another area."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title="No activity recorded yet"
            description="Sign-ins, visit updates, and directory changes will appear here."
          />
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                      {format(new Date(ev.createdAt), 'MMM d, yyyy · HH:mm')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs font-medium text-foreground">
                      {AREA_LABELS[ev.entityType] ?? ev.entityType}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant={
                          ev.action === 'login_failed'
                            ? 'destructive'
                            : ev.action === 'deleted' || ev.action === 'deactivated'
                              ? 'warning'
                              : 'outline'
                        }
                      >
                        {ACTION_LABELS[ev.action] ?? ev.action.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-foreground">
                      <span>{ev.summary}</span>
                      {ev.entityLabel ? (
                        <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                          {ev.entityLabel}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium text-foreground">
                        {ev.actor.fullName || ev.actor.email || 'Unknown'}
                      </div>
                      {ev.actor.fullName && ev.actor.email ? (
                        <div className="text-xs text-muted-foreground">{ev.actor.email}</div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {meta ? <PaginationBar meta={meta} onPageChange={setPage} /> : null}
        </div>
      )}
    </div>
  )
}
