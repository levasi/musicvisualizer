import * as React from 'react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const variantClass: Record<string, string> = {
  default: 'ui-badge--default',
  secondary: 'ui-badge--secondary',
  destructive: 'ui-badge--destructive',
  outline: 'ui-badge--outline',
  ghost: 'ui-badge--ghost',
  link: 'ui-badge--link',
}

export type BadgeVariant = keyof typeof variantClass

function Badge({
  className,
  variant = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & {
  variant?: BadgeVariant
  asChild?: boolean
}) {
  const Comp = asChild ? Slot.Root : 'span'

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn('ui-badge', variantClass[variant] ?? variantClass.default, className)}
      {...props}
    />
  )
}

function badgeVariants(opts?: { variant?: BadgeVariant; className?: string }) {
  return cn('ui-badge', variantClass[opts?.variant ?? 'default'], opts?.className)
}

export { Badge, badgeVariants }
