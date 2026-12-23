import type { VisitStatus, VisitType } from '@/types'

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  scheduled: 'Scheduled',
  checked_in: 'Checked In',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
}

export const VISIT_STATUS_BADGE: Record<VisitStatus, 'info' | 'warning' | 'default' | 'success' | 'secondary' | 'destructive'> = {
  scheduled: 'info',
  checked_in: 'warning',
  in_progress: 'default',
  completed: 'success',
  cancelled: 'secondary',
  no_show: 'destructive',
}

export const VISIT_STATUS_OPTIONS: Array<{ value: VisitStatus; label: string }> = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'checked_in', label: 'Checked In' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_show', label: 'No Show' },
]

export const VISIT_TYPE_LABELS: Record<VisitType, string> = {
  initial: 'Initial Visit',
  follow_up: 'Follow-Up',
  consultation: 'Consultation',
  home_visit: 'Home Visit',
  telehealth: 'Telehealth',
}

export const VISIT_TYPE_OPTIONS: Array<{ value: VisitType; label: string }> = [
  { value: 'initial', label: 'Initial Visit' },
  { value: 'follow_up', label: 'Follow-Up' },
  { value: 'consultation', label: 'Consultation' },
  { value: 'home_visit', label: 'Home Visit' },
  { value: 'telehealth', label: 'Telehealth' },
]

export const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  visits: 'Visits',
  patients: 'Patients',
  clinicians: 'Clinicians',
  audit_log: 'Activity Log',
  users: 'Team Members',
  roles: 'Roles & Permissions',
}
