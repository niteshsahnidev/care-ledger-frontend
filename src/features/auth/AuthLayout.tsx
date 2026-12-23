import React from 'react'

export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <rect x="8.25" y="9.25" width="15.5" height="13.5" rx="2.75" stroke="white" strokeWidth="1.65" />
      <path d="M16 13.25V18.75M13.25 16H18.75" stroke="white" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

function ArchitecturalClinicArt() {
  return (
    <svg
      viewBox="0 0 560 760"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cl-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f4743" />
          <stop offset="55%" stopColor="#0b3633" />
          <stop offset="100%" stopColor="#072624" />
        </linearGradient>
        <linearGradient id="cl-light" x1="0.9" y1="0" x2="0.1" y2="0.9">
          <stop offset="0%" stopColor="#5eead4" stopOpacity="0.15" />
          <stop offset="55%" stopColor="#2dd4bf" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#0b3633" stopOpacity="0" />
        </linearGradient>
        <pattern id="cl-fluted" width="14" height="14" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="14" stroke="#99f6e4" strokeOpacity="0.07" strokeWidth="1" />
        </pattern>
      </defs>

      <rect width="560" height="760" fill="url(#cl-bg)" />
      <polygon points="560,0 560,480 80,760 0,760 0,280" fill="url(#cl-light)" />
      <rect x="332" y="64" width="184" height="296" rx="14" fill="url(#cl-fluted)" stroke="#5eead4" strokeOpacity="0.13" strokeWidth="1" />
      <circle cx="448" cy="176" r="136" stroke="#5eead4" strokeOpacity="0.07" strokeWidth="1" />
    </svg>
  )
}

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(420px,45%)_1fr] bg-card">
      {/* Left panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0b3633] px-12 py-11 text-white">
        <ArchitecturalClinicArt />

        <div className="relative flex items-center gap-3">
          <BrandMark className="h-8 w-8 text-teal-500/90" />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">CareLedger</span>
        </div>

        <div className="relative max-w-sm space-y-3.5">
          <h2 className="text-[30px] font-semibold leading-[1.18] tracking-[-0.03em] text-white text-balance">
            Patient visit tracking for clinic teams.
          </h2>
          <p className="text-[14.5px] leading-[1.6] text-teal-100/75 max-w-[36ch]">
            Schedule clinician appointments, log visits through completion, and export records with full activity history.
          </p>
        </div>

        <p className="relative text-xs text-teal-100/50">
          CareLedger · Patient Visit Tracker
        </p>
      </div>

      {/* Right form surface */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center gap-2.5 lg:hidden">
          <BrandMark className="h-8 w-8 text-primary" />
          <span className="text-base font-semibold tracking-[-0.02em] text-foreground">CareLedger</span>
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px] py-10">
          <div className="mb-8 space-y-1.5">
            <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-foreground">{title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>

        <p className="text-center text-xs text-muted-foreground lg:text-left">
          Internal clinic access
        </p>
      </div>
    </div>
  )
}
