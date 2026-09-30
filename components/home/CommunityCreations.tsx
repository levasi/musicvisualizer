'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Eye, Heart, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { COMMUNITY_CREATIONS } from '@/utils/homepageContent'
import { cn } from '@/lib/utils'

export function CommunityCreations() {
  return (
    <section className="home-community">
      <div className="home-community__inner">
        <div className="home-community__header">
          <h2 className="home-community__title">Community creations</h2>
          <p className="home-community__subtitle">
            See what creators are building with Music Visualizer.
          </p>
        </div>
        <ul className="home-community__list">
          {COMMUNITY_CREATIONS.map((project, i) => (
            <motion.li
              key={project.id}
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <article className="community-card">
                <div
                  className={cn('community-card__preview', project.previewClass)}
                  aria-hidden
                />
                <div className="community-card__body">
                  <div className="community-card__content">
                    <h3 className="community-card__title">{project.title}</h3>
                    <p className="community-card__author">By {project.author}</p>
                    <p className="community-card__description">{project.description}</p>
                    <ul className="community-card__stats">
                      <li className="community-card__stat">
                        <Heart aria-hidden />
                        {project.stats.likes}
                      </li>
                      <li className="community-card__stat">
                        <MessageCircle aria-hidden />
                        {project.stats.comments}
                      </li>
                      <li className="community-card__stat">
                        <Eye aria-hidden />
                        {project.stats.views} views
                      </li>
                    </ul>
                  </div>
                  <Button
                    variant="surface"
                    appButton="home-community-view-project"
                    className="community-card__action"
                    asChild
                  >
                    <Link href="/editor">View Project</Link>
                  </Button>
                </div>
              </article>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
