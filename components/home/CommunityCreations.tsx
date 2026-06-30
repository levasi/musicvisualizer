'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Eye, Heart, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { COMMUNITY_CREATIONS } from '@/utils/homepageContent'
import { cn } from '@/lib/utils'

export function CommunityCreations() {
  return (
    <section className="py-20 sm:py-28 bg-[#08080c] border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Community creations
          </h2>
          <p className="mt-3 text-lg text-white/50">See what creators are building with Music Visualizer.</p>
        </div>
        <ul className="space-y-6">
          {COMMUNITY_CREATIONS.map((project, i) => (
            <motion.li
              key={project.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <article className="flex flex-col sm:flex-row gap-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5 hover:border-white/15 transition-colors">
                <div
                  className={cn(
                    'shrink-0 w-full sm:w-48 aspect-video sm:aspect-square rounded-xl overflow-hidden',
                    project.previewClass,
                  )}
                  aria-hidden
                />
                <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-semibold text-white">{project.title}</h3>
                    <p className="text-sm text-violet-400/80 mt-0.5">By {project.author}</p>
                    <p className="mt-2 text-sm text-white/50 leading-relaxed">{project.description}</p>
                    <ul className="mt-4 flex flex-wrap gap-4 text-xs text-white/40">
                      <li className="flex items-center gap-1.5">
                        <Heart className="size-3.5" aria-hidden />
                        {project.stats.likes}
                      </li>
                      <li className="flex items-center gap-1.5">
                        <MessageCircle className="size-3.5" aria-hidden />
                        {project.stats.comments}
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Eye className="size-3.5" aria-hidden />
                        {project.stats.views} views
                      </li>
                    </ul>
                  </div>
                  <Button
                    variant="outline"
                    className="shrink-0 border-white/15 bg-white/5 text-white hover:bg-white/10"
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
