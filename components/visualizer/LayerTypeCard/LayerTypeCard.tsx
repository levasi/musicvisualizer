import type { ComponentProps, ComponentType, ReactNode, SVGProps } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import styles from './LayerTypeCard.module.scss'

interface LayerTypeCardProps extends Omit<ComponentProps<typeof Button>, 'children' | 'variant' | 'name'> {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  name: ReactNode
  /** Short helper line; hidden on phones. */
  description: ReactNode
}

/** Outline button card for picking a layer type or preset. */
export function LayerTypeCard({ icon: Icon, name, description, className, ...rest }: LayerTypeCardProps) {
  return (
    <Button type="button" variant="outline" className={cn(styles.card, className)} {...rest}>
      <Icon className={styles.icon} aria-hidden />
      <span className={styles.name}>{name}</span>
      <span className={styles.description}>{description}</span>
    </Button>
  )
}
