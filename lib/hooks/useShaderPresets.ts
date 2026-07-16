'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ShaderPreset } from '@/types/shaderPreset'

/** Shader presets are publicly readable so template listings and embeds can preview them. */
export function useShaderPresets(): { presets: ShaderPreset[]; loaded: boolean; reload: () => Promise<void> } {
  const [presets, setPresets] = useState<ShaderPreset[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/shader-presets', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load shader presets')
      const data = await res.json()
      setPresets(Array.isArray(data.presets) ? data.presets : [])
    } catch {
      setPresets([])
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return { presets, loaded, reload }
}
