'use client'

import { Box, CircleDot, FlaskConical, ImageIcon, Palette, Timer, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LAYER_TYPE_LABELS } from '@/types/layers'

interface AddLayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectImage: () => void
  onSelectText: () => void
  onSelectTimer: () => void
  onSelectCircularBars: () => void
  onSelectColor: () => void
  onSelectText3D: () => void
  onSelectShader: () => void
}

const LAYER_TYPE_CARD_CLASS =
  'h-auto w-full min-w-0 flex-col items-start gap-2 whitespace-normal py-4 px-3 text-left'

export function AddLayerDialog({
  open,
  onOpenChange,
  onSelectImage,
  onSelectText,
  onSelectTimer,
  onSelectCircularBars,
  onSelectColor,
  onSelectText3D,
  onSelectShader,
}: AddLayerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add layer</DialogTitle>
          <DialogDescription>Choose a layer type to add to your project.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-image"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectImage}
          >
            <ImageIcon className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.image}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Upload or link an image asset
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-text"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectText}
          >
            <Type className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.text}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Add a customizable text layer
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-timer"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectTimer}
          >
            <Timer className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.timer}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Live track minutes and seconds
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-circular-bars"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectCircularBars}
          >
            <CircleDot className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.circularBars}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Animated radial frequency bars
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-color"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectColor}
          >
            <Palette className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.color}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Solid fills, gradients, borders, and blur
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-text3d"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectText3D}
          >
            <Box className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.text3d}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              Extruded, lit 3D text
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            appButton="add-layer-shader"
            className={LAYER_TYPE_CARD_CLASS}
            onClick={onSelectShader}
          >
            <FlaskConical className="size-5 text-primary" aria-hidden />
            <span className="font-medium">{LAYER_TYPE_LABELS.shader}</span>
            <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
              GLSL shader from the preset library
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
