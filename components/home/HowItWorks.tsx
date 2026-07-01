'use client'

import { motion } from 'framer-motion'
import { Download, Music, Palette, Upload } from 'lucide-react'
import { HOW_IT_WORKS } from '@/utils/homepageContent'

const STEP_ICONS = [Upload, Music, Palette, Download] as const

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 sm:py-28 bg-background border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">How it works</h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Create beautiful music visualizations in minutes.
          </p>
        </div>
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((step, i) => {
            const Icon = STEP_ICONS[i] ?? Upload
            return (
              <motion.li
                key={step.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="relative text-center"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-ring/20 border border-primary/20 text-primary mb-4">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="block text-xs font-bold text-primary/80 uppercase tracking-wider mb-2">
                  Step {step.step}
                </span>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{step.description}</p>
              </motion.li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
