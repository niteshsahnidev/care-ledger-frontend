export interface ApiResponse<T> {
  data: T
  meta?: PaginationMeta
  error: null | {
    code: string
    message: string
    details?: Array<{ field: string; message: string }>
  }
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface RoleSummary {
  id: string
  name: string
  slug: string
  isSystem: boolean
}

export interface PermissionItem {
  id: string
  key: string
  module: string
  action: string
  label: string
  description: string | null
}

export interface RoleItem extends RoleSummary {
  description: string | null
  userCount: number
  permissions: PermissionItem[]
  createdAt?: string
  updatedAt?: string
}

export interface AuthUser {
  id: string
  email: string
  fullName: string
  isActive: boolean
  isSuperAdmin: boolean
  role: RoleSummary | null
  permissions: string[]
}

export interface UserItem {
  id: string
  email: string
  fullName: string
  isActive: boolean
  isSuperAdmin: boolean
  lastLoginAt: string | null
  role: RoleSummary | null
  createdAt: string
  updatedAt: string
}

export interface PatientItem {
  id: string
  mrn: string
  fullName: string
  dateOfBirth: string | null
  phone: string | null
  email: string | null
  primaryLocation: string | null
  status: 'active' | 'inactive'
  createdAt: string
  updatedAt: string
}

export interface ClinicianItem {
  id: string
  employeeCode: string
  fullName: string
  specialty: string
  department: string | null
  email: string | null
  phone: string | null
  status: 'active' | 'on_leave' | 'inactive'
  createdAt: string
  updatedAt: string
}

export type VisitStatus =
  | 'scheduled'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show'

export type VisitType =
  | 'initial'
  | 'follow_up'
  | 'consultation'
  | 'home_visit'
  | 'telehealth'

export interface VisitItem {
  id: string
  visitCode: string
  visitType: VisitType
  status: VisitStatus
  allowedNextStatuses: VisitStatus[]
  scheduledStart: string
  scheduledEnd: string
  actualStart: string | null
  actualEnd: string | null
  durationMinutes: number | null
  location: string | null
  reason: string | null
  outcomeSummary: string | null
  patient: { id: string; mrn: string; fullName: string; phone?: string | null; email?: string | null } | null
  clinician: {
    id: string
    employeeCode: string
    fullName: string
    specialty: string
    department?: string | null
  } | null
  createdAt: string
  updatedAt: string
}

export interface VisitNoteItem {
  id: string
  body: string
  isInternal: boolean
  author: { id: string; fullName: string; email: string } | null
  createdAt: string
}

export interface VisitEventItem {
  id: string
  eventType: string
  previousValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  actor: { id: string; fullName: string; email: string } | null
  visit?: { id: string; visitCode: string } | null
  createdAt: string
}

export type ActivityEntityType = 'auth' | 'visit' | 'patient' | 'clinician' | 'user' | 'role'

export interface ActivityLogItem {
  id: string
  entityType: ActivityEntityType
  entityId: string | null
  entityLabel: string | null
  action: string
  summary: string
  actor: { id: string | null; fullName: string | null; email: string | null }
  ipAddress: string | null
  createdAt: string
}

export interface VisitDetail extends VisitItem {
  notes: VisitNoteItem[]
  events: VisitEventItem[]
}

export interface MetricsSummary {
  periodDays: number
  kpis: {
    totalVisits: number
    todayCount: number
    completionRate: number | null
    noShowRate: number | null
    avgDurationMinutes: number | null
    onTimeStartRate: number | null
    overdueCount: number
    totalPatients: number
    activeClinicians: number
  }
  trend: Array<{ date: string; count: number }>
  statusBreakdown: Array<{ status: VisitStatus; count: number }>
  clinicianWorkload: Array<{ clinicianId: string; fullName: string; specialty: string; count: number }>
  overdueQueue: Array<{
    id: string
    visitCode: string
    status: VisitStatus
    scheduledStart: string
    scheduledEnd: string
    patient: { id: string; mrn: string; fullName: string } | null
    clinician: { id: string; fullName: string; specialty: string } | null
  }>
}
