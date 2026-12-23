import React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

interface FormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  submitLabel: string
  cancelLabel?: string
  isSubmitting?: boolean
  error?: string | null
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
  size?: 'md' | 'lg' | 'xl'
  children: React.ReactNode
}

const SIZE_CLASSES = {
  md: 'max-w-md',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
}

/**
 * Standard slide-over drawer for all create/edit forms:
 * sticky header, independently scrollable body, and sticky footer action bar.
 */
export function FormDrawer({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  cancelLabel = 'Cancel',
  isSubmitting = false,
  error,
  onSubmit,
  size = 'lg',
  children,
}: FormDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => (!isSubmitting ? onOpenChange(next) : undefined)}>
      <SheetContent side="right" className={cn(SIZE_CLASSES[size])}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>

        <form onSubmit={onSubmit} className="flex flex-1 flex-col min-h-0">
          <SheetBody className="space-y-5">
            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            ) : null}
            {children}
          </SheetBody>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
