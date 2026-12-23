import React, { useRef, useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface TruncatedTextProps {
  children: React.ReactNode
  tooltip?: string
  className?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  as?: 'span' | 'p' | 'div'
}

/**
 * Renders single-line truncated text and shows a tooltip ONLY when
 * the text actually overflows its container (scrollWidth > clientWidth).
 */
export function TruncatedText({
  children,
  tooltip,
  className,
  side = 'top',
  as = 'span',
}: TruncatedTextProps) {
  const isOverflowingRef = useRef(false)
  const [open, setOpen] = useState(false)

  const label =
    tooltip ?? (typeof children === 'string' || typeof children === 'number' ? String(children) : '')

  const measure = (el: HTMLElement) => {
    isOverflowingRef.current = el.scrollWidth > el.clientWidth + 1
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setOpen(false)
      return
    }
    if (label && isOverflowingRef.current) {
      setOpen(true)
    }
  }

  const Tag = as

  return (
    <Tooltip open={open} onOpenChange={handleOpenChange}>
      <TooltipTrigger asChild>
        <Tag
          className={cn('block truncate', className)}
          onPointerEnter={(e) => measure(e.currentTarget)}
          onFocus={(e) => measure(e.currentTarget)}
        >
          {children}
        </Tag>
      </TooltipTrigger>
      {label ? <TooltipContent side={side}>{label}</TooltipContent> : null}
    </Tooltip>
  )
}
