'use client'

import { motion } from 'framer-motion'
import { WHY_CREATORS } from '@/utils/homepageContent'

export function WhyCreators() {
  return (
    <section className="py-20 sm:py-28 border-t border-border bg-card">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Why creators choose us
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            A creative tool built for musicians, producers, and visual artists—not a one-size-fits-all
            template site.
          </p>
        </div>
        <ul className="grid gap-6 md:grid-cols-3">
          {WHY_CREATORS.map((item, i) => (
            <motion.li
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="rounded-2xl border border-border bg-gradient-to-b from-muted/30 to-transparent p-6 sm:p-8"
            >
              <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
              <p className="mt-3 text-muted-foreground leading-relaxed">{item.description}</p>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
