import { Container } from 'pixi.js'
import type { LayerRenderContext, LayerRenderer } from '@/layers/shared/contracts'
import { MIST3D_THICKNESS_MOD_GAIN, type Mist3DLayer } from '@/layers/mist3d/model'
import type { PixiMist3DRenderer } from '@/layers/mist3d/Renderer'

type Mist3DModule = typeof import('@/layers/mist3d/Renderer')
let moduleLoad: Promise<Mist3DModule> | null = null

/** three.js is large; only projects that actually have a Mist 3D layer download it. */
function loadMist3DModule(): Promise<Mist3DModule> {
  moduleLoad ??= import('@/layers/mist3d/Renderer').catch((err: unknown) => {
    // Let the next layer retry instead of caching a failed chunk download forever.
    moduleLoad = null
    throw err
  })
  return moduleLoad
}

/**
 * Synchronous `LayerRenderer` facade over the lazily loaded three.js renderer.
 * Draws nothing until the chunk arrives; `whenReady` lets export wait for it.
 */
export function createMist3DLayerRenderer(root: Container): LayerRenderer {
  const container = new Container()
  container.visible = false
  root.addChild(container)

  let impl: PixiMist3DRenderer | null = null
  let disposed = false
  let invalidate: (() => void) | null = null
  let pointerHandler: Parameters<LayerRenderer['setPointerDownHandler']>[0] = null

  const ready = loadMist3DModule()
    .then((mod) => {
      if (disposed) return
      impl = new mod.PixiMist3DRenderer(container)
      impl.setPointerDownHandler(pointerHandler)
      invalidate?.()
    })
    .catch(() => {
      /* chunk failed: the layer stays blank rather than breaking the stack */
    })

  return {
    update(ctx: LayerRenderContext) {
      if (!impl) return
      const layer = ctx.layer as Mist3DLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
          thickness:
            (layer.thickness ?? 1) + (ctx.transform.intensityAdd ?? 0) * MIST3D_THICKNESS_MOD_GAIN,
        },
      )
    },
    dispose() {
      disposed = true
      impl?.dispose()
      impl = null
      try {
        root.removeChild(container)
      } catch {
        /* already detached */
      }
      container.destroy({ children: true })
    },
    getContainer: () => container,
    getBoundsRect: () => impl?.getBoundsRect() ?? { x: 0, y: 0, width: 0, height: 0 },
    containsTarget: (node) => impl?.containsTarget(node) ?? false,
    setPointerDownHandler(handler) {
      pointerHandler = handler
      impl?.setPointerDownHandler(handler)
    },
    setInvalidateHandler(handler) {
      invalidate = handler
    },
    whenReady: () => ready,
  }
}
