'use client'

import { useStoredBoolean } from '@/lib/hooks/useStoredBoolean'

const STORAGE_KEY = 'musicvisualizer:layer-snap-enabled'

export function useLayerSnapEnabled(defaultEnabled = true) {
  const { value: enabled, setValue: setEnabled, toggle } = useStoredBoolean(
    STORAGE_KEY,
    defaultEnabled,
  )
  return { enabled, setEnabled, toggle }
}
