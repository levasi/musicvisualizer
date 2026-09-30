'use client'

import { motion } from 'framer-motion'
import { TESTIMONIALS } from '@/utils/homepageContent'

export function Testimonials() {
  return (
    <section className="home-testimonials">
      <div className="home-testimonials__inner">
        <h2 className="home-testimonials__title">Loved by creators</h2>
        <ul className="home-testimonials__grid">
          {TESTIMONIALS.map((item, i) => (
            <motion.li
              key={item.author}
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="testimonial-card"
            >
              <blockquote className="testimonial-card__quote">&ldquo;{item.quote}&rdquo;</blockquote>
              <footer className="testimonial-card__footer">
                <cite className="testimonial-card__author">{item.author}</cite>
                <p className="testimonial-card__role">{item.role}</p>
              </footer>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
