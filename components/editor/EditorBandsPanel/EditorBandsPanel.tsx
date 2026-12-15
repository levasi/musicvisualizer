'use client'

import { Trash2 } from 'lucide-react'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { VisualizerLayer } from '@/types/layers'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FrequencyBandSettings } from '@/components/visualizer/FrequencyBandSettings/FrequencyBandSettings'
import { formatSpectrumHz } from '@/features/audio/frequencySpectrum'
import { cn } from '@/lib/utils'
import styles from './EditorBandsPanel.module.scss'

interface EditorBandsPanelProps {
  bands: SpectrumFrequencyBand[]
  layers: VisualizerLayer[]
  selectedBandId: string | null
  onSelectedBandIdChange: (id: string | null) => void
  onBandsChange: (bands: SpectrumFrequencyBand[]) => void
}

/** Left sidebar section: band list plus settings for the selected band. */
export function EditorBandsPanel({
  bands,
  layers,
  selectedBandId,
  onSelectedBandIdChange,
  onBandsChange,
}: EditorBandsPanelProps) {
  const selectedBand = bands.find((band) => band.id === selectedBandId) ?? null

  return (
    <Card className={styles.panel}>
      <CardHeader className="studio-panel-header">
        <CardTitle className="studio-panel-title">Frequency bands</CardTitle>
      </CardHeader>

      <CardContent className="studio-panel-body studio-sidebar-scroll">
        {bands.length === 0 ? (
          <p className={styles.hint}>
            Double-click the spectrum graph below the canvas to add a band.
          </p>
        ) : (
          <ul className={styles.list}>
            {bands.map((band) => (
              <li key={band.id} className={styles.row}>
                <button
                  type="button"
                  className={cn(
                    styles.item,
                    band.id === selectedBandId && styles.itemActive,
                  )}
                  aria-pressed={band.id === selectedBandId}
                  onClick={() =>
                    onSelectedBandIdChange(band.id === selectedBandId ? null : band.id)
                  }
                >
                  <span
                    className={styles.swatch}
                    style={band.color ? { background: band.color } : undefined}
                    aria-hidden
                  />
                  <span className={styles.name}>{band.name}</span>
                  <span className={styles.hz}>{formatSpectrumHz(band.centerHz)}</span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  appButton="spectrum-band-delete"
                  className={styles.delete}
                  aria-label={`Delete ${band.name}`}
                  title="Delete band"
                  onClick={() => {
                    const remaining = bands.filter((entry) => entry.id !== band.id)
                    onBandsChange(remaining)
                    if (band.id === selectedBandId) {
                      // Select the band that slides into this slot (or the new last one).
                      const index = bands.findIndex((entry) => entry.id === band.id)
                      const next = remaining[Math.min(index, remaining.length - 1)]
                      onSelectedBandIdChange(next?.id ?? null)
                    }
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {selectedBand ? (
          <FrequencyBandSettings
            band={selectedBand}
            layers={layers}
            onPatch={(patch) =>
              onBandsChange(
                bands.map((band) => (band.id === selectedBand.id ? { ...band, ...patch } : band)),
              )
            }
          />
        ) : bands.length ? (
          <p className={styles.hint}>Select a band to edit its settings.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
