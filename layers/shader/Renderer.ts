import { Container, Rectangle, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import type { ShaderLayer } from '@/layers/shader/model'
import type { ShaderPreset } from '~/types/shaderPreset'
import type { AudioReactiveState } from '~/types/visualizer'
import type { EngineSize } from '~/engine/types'
import { ShaderLayerFilter } from '~/engine/pixi/ShaderLayerFilter'

interface ShaderLayerBounds {
  x: number
  y: number
  width: number
  height: number
}

/** Full-frame quad rendering a dynamically compiled `ShaderLayerFilter` for one shader layer. */
export class PixiShaderLayerRenderer {
  private readonly container: Container
  private readonly sprite: Sprite
  private filter: ShaderLayerFilter | null = null
  private compiledKey: string | null = null
  private compileError: string | null = null
  private disposed = false
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  private selectionEnabled = false
  private selectionBounds: ShaderLayerBounds = { x: 0, y: 0, width: 0, height: 0 }

  constructor(parent: Container) {
    this.container = new Container()
    this.sprite = new Sprite(Texture.WHITE)
    this.sprite.anchor.set(0.5)
    this.container.addChild(this.sprite)
    parent.addChild(this.container)
  }

  getCompileError(): string | null {
    return this.compileError
  }

  update(
    layer: ShaderLayer,
    preset: ShaderPreset | null,
    size: EngineSize,
    elapsed: number,
    zIndex: number,
    audio: AudioReactiveState | null = null,
    audioMix = 1,
  ) {
    if (this.disposed) return
    this.container.visible = layer.visible
    this.container.zIndex = zIndex
    if (!layer.visible || !preset) {
      this.sprite.visible = false
      return
    }

    const key = `${preset.id}:${preset.data.fragmentShader}`
    if (key !== this.compiledKey) {
      this.compiledKey = key
      if (this.filter) {
        this.sprite.filters = []
        try {
          this.filter.destroy()
        } catch {
          /* teardown race */
        }
        this.filter = null
      }
      try {
        this.filter = new ShaderLayerFilter(preset.data.fragmentShader, preset.data.uniformDefs)
        this.sprite.filters = [this.filter]
        this.compileError = null
      } catch (err) {
        this.compileError = err instanceof Error ? err.message : 'Shader failed to compile'
        this.sprite.filters = []
      }
    }

    this.sprite.visible = !!this.filter
    if (!this.filter) return

    this.filter.time = elapsed
    if (audio) this.filter.setAudio(audio, audioMix)
    this.filter.setLayerOffset(layer.offsetX, layer.offsetY)
    for (const def of preset.data.uniformDefs) {
      this.filter.setUniformValue(def.name, layer.uniformValues[def.name] ?? def.defaultValue)
    }

    // Keep the quad centered — Position X/Y is exposed to GLSL as uOffsetX/uOffsetY so
    // effects (e.g. black hole) can move inside the frame without cropping the layer.
    const clampedScale = Math.min(1, Math.max(0.01, layer.scale))
    const width = Math.max(1, size.width * clampedScale)
    const height = Math.max(1, size.height * clampedScale)
    this.sprite.width = width
    this.sprite.height = height
    this.sprite.position.set(size.width / 2, size.height / 2)
    this.sprite.rotation = -(layer.rotation * Math.PI) / 180
    this.sprite.alpha = layer.opacity

    this.selectionBounds = {
      x: this.sprite.x - width / 2,
      y: this.sprite.y - height / 2,
      width,
      height,
    }
    if (this.selectionEnabled) {
      this.container.hitArea = new Rectangle(-width / 2, -height / 2, width, height)
    }
  }

  getContainer(): Container {
    return this.container
  }

  containsTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (current === this.container || current === this.sprite) return true
      if (current === this.container.parent) break
      current = current.parent
    }
    return false
  }

  getBoundsRect(): ShaderLayerBounds {
    return { ...this.selectionBounds }
  }

  setSelectionInteractivity(
    enabled: boolean,
    selected: boolean,
    onPointerDown?: (event: FederatedPointerEvent) => void,
    locked = false,
  ) {
    this.selectionEnabled = enabled

    if (this.pointerDownHandler) {
      this.container.off('pointerdown', this.pointerDownHandler)
      this.pointerDownHandler = undefined
    }

    if (!enabled || !onPointerDown) {
      this.container.eventMode = 'none'
      this.container.cursor = 'default'
      this.container.hitArea = null
      return
    }

    this.pointerDownHandler = onPointerDown
    this.container.on('pointerdown', this.pointerDownHandler)
    this.container.eventMode = 'static'
    this.container.cursor = locked || !selected ? 'pointer' : 'move'
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.pointerDownHandler) {
      this.container.off('pointerdown', this.pointerDownHandler)
      this.pointerDownHandler = undefined
    }
    this.container.parent?.removeChild(this.container)
    if (this.filter) {
      try {
        this.filter.destroy()
      } catch {
        /* teardown race */
      }
      this.filter = null
    }
    this.container.destroy({ children: true })
  }
}
