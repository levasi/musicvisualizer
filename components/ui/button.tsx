import * as React from 'react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const variantClass: Record<string, string> = {
  default: 'ui-btn--default',
  cta: 'ui-btn--cta',
  surface: 'ui-btn--surface',
  outline: 'ui-btn--outline',
  secondary: 'ui-btn--secondary',
  ghost: 'ui-btn--ghost',
  onDark: 'ui-btn--on-dark',
  play: 'ui-btn--play',
  avatar: 'ui-btn--avatar',
  destructive: 'ui-btn--destructive',
  link: 'ui-btn--link',
}

const sizeClass: Record<string, string> = {
  default: 'ui-btn--default-size',
  xs: 'ui-btn--xs',
  sm: 'ui-btn--sm',
  lg: 'ui-btn--lg',
  hero: 'ui-btn--hero',
  play: 'ui-btn--play-size',
  icon: 'ui-btn--icon',
  'icon-xs': 'ui-btn--icon-xs',
  'icon-sm': 'ui-btn--icon-sm',
  'icon-lg': 'ui-btn--icon-lg',
}

export type ButtonVariant = keyof typeof variantClass
export type ButtonSize = keyof typeof sizeClass

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  appButton,
  ...props
}: React.ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  asChild?: boolean
  /** Semantic class suffix, e.g. appButton="editor-save" → app-btn app-btn--editor-save */
  appButton?: string
}) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        'ui-btn',
        variantClass[variant] ?? variantClass.default,
        sizeClass[size] ?? sizeClass.default,
        appButton && appBtn(appButton),
        className,
      )}
      {...props}
    />
  )
}

/** @deprecated Prefer SCSS BEM classes via Button props — kept for rare className composition. */
function buttonVariants(opts?: { variant?: ButtonVariant; size?: ButtonSize; className?: string }) {
  return cn(
    'ui-btn',
    variantClass[opts?.variant ?? 'default'],
    sizeClass[opts?.size ?? 'default'],
    opts?.className,
  )
}

export { Button, buttonVariants }
