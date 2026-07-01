'use client'

import { ChevronDown } from 'lucide-react'
import { FAQ_ITEMS } from '@/utils/homepageContent'
import { cn } from '@/lib/utils'

export function HomeFaq() {
  return (
    <section id="faq" className="py-20 sm:py-28 bg-background border-t border-border">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground text-center mb-12">
          Frequently asked questions
        </h2>
        <div className="w-full divide-y divide-border border-y border-border">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="group">
              <summary
                className={cn(
                  'flex cursor-pointer list-none items-center justify-between gap-4 py-5',
                  'text-left text-sm font-medium text-foreground transition-colors',
                  'hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
                  '[&::-webkit-details-marker]:hidden',
                )}
              >
                <span>{item.question}</span>
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="text-muted-foreground leading-relaxed pb-5">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
