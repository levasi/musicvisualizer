'use client'

import { motion } from 'framer-motion'
import { TESTIMONIALS } from '@/utils/homepageContent'

export function Testimonials() {
  return (
    <section className="py-20 sm:py-28 bg-[#08080c] border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white text-center mb-14">
          Loved by creators
        </h2>
        <ul className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((item, i) => (
            <motion.li
              key={item.author}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 sm:p-8"
            >
              <blockquote className="text-white/70 leading-relaxed">&ldquo;{item.quote}&rdquo;</blockquote>
              <footer className="mt-6 pt-6 border-t border-white/[0.06]">
                <cite className="not-italic font-semibold text-white text-sm">{item.author}</cite>
                <p className="text-xs text-white/40 mt-0.5">{item.role}</p>
              </footer>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
