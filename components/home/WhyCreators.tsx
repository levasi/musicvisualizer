'use client'

import { motion } from 'framer-motion'
import { WHY_CREATORS } from '@/utils/homepageContent'

export function WhyCreators() {
  return (
    <section className="home-why">
      <div className="home-why__inner">
        <div className="home-why__header">
          <h2 className="home-why__title">Why creators choose us</h2>
          <p className="home-why__subtitle">
            A creative tool built for musicians, producers, and visual artists—not a one-size-fits-all
            template site.
          </p>
        </div>
        <ul className="home-why__grid">
          {WHY_CREATORS.map((item, i) => (
            <motion.li
              key={item.title}
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="why-card"
            >
              <h3 className="why-card__title">{item.title}</h3>
              <p className="why-card__description">{item.description}</p>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
