'use client'

import { useStoredBoolean } from '@/lib/hooks/useStoredBoolean'

const STORAGE_KEY = 'musicvisualizer:spectrum-panel-visible'

export function useSpectrumPanelVisible(defaultVisible = false) {
  const { value: visible, setValue: setVisible, toggle } = useStoredBoolean(
    STORAGE_KEY,
    defaultVisible,
  )
  return { visible, setVisible, toggle }
}
