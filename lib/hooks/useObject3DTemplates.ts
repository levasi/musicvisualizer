'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Object3DTemplate } from '@/types/object3dTemplate'

/** 3D templates are publicly readable so editor pickers and listing previews can load them. */
export function useObject3DTemplates(): {
  templates: Object3DTemplate[]
  loaded: boolean
  reload: () => Promise<void>
} {
  const [templates, setTemplates] = useState<Object3DTemplate[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/object3d-templates', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load 3D templates')
      const data = await res.json()
      setTemplates(Array.isArray(data.templates) ? data.templates : [])
    } catch {
      setTemplates([])
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return { templates, loaded, reload }
}
