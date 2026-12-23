import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowRight, CalendarClock, Plus, Stethoscope } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, extractErrorMessage } from '@/api/client'
import { PermissionGate } from '@/components/shared/PermissionGate'
import { EmptyState, ErrorState, PageHeader } from '@/components/shared/StateViews'
import { TruncatedText } from '@/components/shared/TruncatedText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { VISIT_STATUS_BADGE, VISIT_STATUS_LABELS } from '@/lib/constants'
import type { ApiResponse, MetricsSummary, VisitStatus } from '@/types'

const STATUS_BAR_COLORS: Record<VisitStatus, string> = {
  scheduled: 'bg-sky-500',
  checked_in: 'bg-amber-500',
  in_progress: 'bg-teal-600',
  completed: 'bg-emerald-600',
  cancelled: 'bg-slate-400',
  no_show: 'bg-rose-500',
}

export function DashboardPage() {
  const [days, setDays] = useState('30')
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

  const query = useQuery({
    queryKey: ['metrics-summary', days, tz],
    queryFn: async ({ signal }) => {
      const res = await api.get<ApiResponse<MetricsSummary>>('/metrics/summary', {
        params: { days, tz },
        signal,
      })
      return res.data.data
    },
  })

  const data = query.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Track visit volume, timeliness, and items needing follow-up."
        actions={
          <>
            <div className="w-36">
              <Select value={days} onValueChange={setDays}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <PermissionGate permission="visits:add">
              <Button asChild>
                <Link to="/visits?new=1">
                  <Plus className="h-4 w-4" />
                  Schedule visit
                </Link>
              </Button>
            </PermissionGate>
          </>
        }
      />

      {query.isLoading ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-5 space-y-2.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-16" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <Skeleton className="h-72 rounded-xl xl:col-span-2" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      ) : query.isError ? (
        <ErrorState message={extractErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : data ? (
        <>
          {/* Unified Summary Strip */}
          <div className="rounded-xl border border-border bg-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-border overflow-hidden">
            <SummaryMetric
              label="Total visits"
              value={String(data.kpis.totalVisits)}
              note={`${data.kpis.todayCount} scheduled today`}
            />
            <SummaryMetric
              label="Completion rate"
              value={data.kpis.completionRate !== null ? `${data.kpis.completionRate}%` : '—'}
              note={data.kpis.noShowRate !== null ? `${data.kpis.noShowRate}% no-show` : 'No completed visits yet'}
            />
            <SummaryMetric
              label="Average duration"
              value={data.kpis.avgDurationMinutes !== null ? `${data.kpis.avgDurationMinutes} min` : '—'}
              note={data.kpis.onTimeStartRate !== null ? `${data.kpis.onTimeStartRate}% started on time` : 'Starts not recorded yet'}
            />
            <SummaryMetric
              label="Overdue"
              value={String(data.kpis.overdueCount)}
              note={`${data.kpis.totalPatients} patients · ${data.kpis.activeClinicians} clinicians`}
              highlight={data.kpis.overdueCount > 0}
            />
          </div>

          {/* Primary Analytics Row */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle>Visit volume</CardTitle>
                <CardDescription>Daily scheduled visits over the last {data.periodDays} days</CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {data.trend.length === 0 ? (
                  <EmptyState
                    icon={<CalendarClock className="h-5 w-5" />}
                    title="No visits in this date range"
                    description="Schedule a visit to start seeing daily activity here."
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.trend} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8ee" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => format(new Date(v), 'MMM d')}
                          tick={{ fontSize: 12, fill: '#526071' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: '#526071' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: '#f1f5f9' }}
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e2e8ee',
                            fontSize: '12px',
                            boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
                          }}
                          labelFormatter={(label) => format(new Date(String(label)), 'MMM d, yyyy')}
                        />
                        <Bar dataKey="count" name="Visits" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>By status</CardTitle>
                <CardDescription>Breakdown for the last {data.periodDays} days</CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {data.statusBreakdown.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No visit statuses recorded yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.statusBreakdown.map((item) => {
                      const total = Math.max(data.kpis.totalVisits, 1)
                      const pct = Math.round((item.count / total) * 100)
                      return (
                        <div key={item.status} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-foreground">
                              {VISIT_STATUS_LABELS[item.status] ?? item.status}
                            </span>
                            <span className="tabular-nums text-xs text-muted-foreground">
                              <strong className="text-foreground">{item.count}</strong> · {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                            <div
                              className={`h-full rounded-full ${STATUS_BAR_COLORS[item.status] ?? 'bg-primary'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Operational Follow-up Row */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Needs follow-up</CardTitle>
                  <CardDescription>Open visits past their scheduled end time</CardDescription>
                </div>
                {data.overdueQueue.length > 0 ? (
                  <Button asChild variant="ghost" size="sm" className="text-primary">
                    <Link to="/visits">
                      View all
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="pt-0">
                {data.overdueQueue.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                    No overdue visits right now.
                  </div>
                ) : (
                  <div className="divide-y divide-border -mx-5">
                    {data.overdueQueue.map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {v.visitCode}
                            </span>
                            <Badge variant={VISIT_STATUS_BADGE[v.status]}>
                              {VISIT_STATUS_LABELS[v.status]}
                            </Badge>
                          </div>
                          <TruncatedText
                            as="p"
                            className="mt-1 text-sm font-medium text-foreground"
                            tooltip={`${v.patient?.fullName ?? 'Unknown patient'} with ${v.clinician?.fullName ?? 'Unknown clinician'}`}
                          >
                            {v.patient?.fullName ?? 'Unknown patient'}
                            <span className="font-normal text-muted-foreground">
                              {' '}with {v.clinician?.fullName ?? 'Unknown clinician'}
                            </span>
                          </TruncatedText>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums shrink-0">
                          <span>Ended {format(new Date(v.scheduledEnd), 'MMM d, HH:mm')}</span>
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/visits?visitId=${v.id}`}>Review</Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Clinician workload</CardTitle>
                <CardDescription>Most active clinicians in the last {data.periodDays} days</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {data.clinicianWorkload.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
                    <Stethoscope className="h-5 w-5 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">No visits assigned yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {data.clinicianWorkload.map((item) => {
                      const max = Math.max(...data.clinicianWorkload.map((w) => w.count), 1)
                      const pct = Math.round((item.count / max) * 100)
                      return (
                        <div key={item.clinicianId} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <TruncatedText className="font-medium text-foreground min-w-0">
                              {item.fullName}
                            </TruncatedText>
                            <span className="tabular-nums text-xs font-semibold text-foreground shrink-0">
                              {item.count}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                            </div>
                            <TruncatedText className="text-[11px] text-muted-foreground max-w-[110px]">
                              {item.specialty}
                            </TruncatedText>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}

function SummaryMetric({
  label,
  value,
  note,
  highlight = false,
}: {
  label: string
  value: string
  note: string
  highlight?: boolean
}) {
  return (
    <div className="p-5 sm:px-6">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p
        className={`mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${
          highlight ? 'text-amber-700' : 'text-foreground'
        }`}
      >
        {value}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </div>
  )
}
