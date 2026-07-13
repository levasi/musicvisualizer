'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ShaderPreset } from '@/types/shaderPreset'
import { useAuth } from '@/lib/providers/auth-provider'

/** Shader presets are readable by any signed-in user (only admins can create/edit them). */
export function useShaderPresets(): { presets: ShaderPreset[]; loaded: boolean; reload: () => Promise<void> } {
  const { isLoggedIn } = useAuth()
  const [presets, setPresets] = useState<ShaderPreset[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    if (!isLoggedIn) {
      setPresets([])
      setLoaded(true)
      return
    }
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
  }, [isLoggedIn])

  useEffect(() => {
    void reload()
  }, [reload])

  return { presets, loaded, reload }
}
