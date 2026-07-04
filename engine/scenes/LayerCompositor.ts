import * as THREE from 'three'
import type { ImageLayer, TextLayer, TextLikeLayer, VisualizerLayer } from '~/types/layers'
import { imageLayerFit, textLayerContentKey } from '~/types/layers'
import type { EngineSize, IPresetScene, PresetSceneContext } from '~/engine/types'
import type { CinematicPreset } from '~/types/visualizer'
import { createTextLayerTexture } from '~/utils/createTextLayerTexture'
import {
  computeCoverPlaneSize,
  computeContainPlaneSize,
  getViewPlaneSize,
  resetTextureFit,
} from '~/utils/imageLayerFit'
import { computeTextPlaneSize } from '~/utils/textLayerFit'
import { loadUprightImageTexture } from '~/utils/loadUprightImage'
import { computeLayerModulationDeltas } from '~/utils/layerParamModulation'
import { SpectrumBandHitTrackerStore, type SpectrumDriveSnapshot } from '~/utils/spectrumBandHits'
import {
  createImageLayerShaderMaterial,
  isImageLayerShaderMaterial,
  syncImageLayerShaderMaterial,
  type ImageLayerShaderMaterial,
} from '~/utils/imageLayerMaterial'

interface LayerMeshEntry {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial | ImageLayerShaderMaterial
  texture: THREE.Texture | null
  layerId: string
  kind: 'image' | 'text'
  contentKey: string | null
  planeWidth: number
  planeHeight: number
}

/**
 * Composites user-defined layers onto a blank scene (plain images + text, no shader FX).
 */
export class LayerCompositor implements IPresetScene {
  readonly id = 'neon-pulse' as CinematicPreset

  private sceneRef: THREE.Scene | null = null
  private lastCtx: PresetSceneContext | null = null
  private layerMeshes = new Map<string, LayerMeshEntry>()
  private layerStructureSignature = ''
  private viewportKey = ''
  private spectrum: SpectrumDriveSnapshot | null = null
  private readonly bandHitStore = new SpectrumBandHitTrackerStore()
  private readonly bgColor = new THREE.Color()

  init(ctx: PresetSceneContext) {
    this.sceneRef = ctx.scene
    this.lastCtx = ctx
    this.applyBackground(ctx)
    this.syncLayers(ctx.settings.layers ?? [], ctx)
  }

  private applyBackground(ctx: PresetSceneContext) {
    const bg = ctx.settings.backgroundColor
    if (bg === 'transparent' || bg === '#00000000') {
      ctx.scene.background = null
      return
    }
    this.bgColor.set(bg)
    ctx.scene.background = this.bgColor
  }

  syncLayers(layers: VisualizerLayer[], ctx: PresetSceneContext) {
    this.lastCtx = ctx
    const structSig = this.layerStructureSignatureOf(layers)
    if (structSig !== this.layerStructureSignature) {
      this.layerStructureSignature = structSig
      this.reconcileLayers(layers, ctx)
    }
    this.applyBackground(ctx)
    this.applyAllLayerVisuals(ctx)
  }

  private disposeLayerEntry(id: string) {
    const entry = this.layerMeshes.get(id)
    if (!entry) return
    this.sceneRef?.remove(entry.mesh)
    entry.mesh.geometry.dispose()
    entry.material.dispose()
    entry.texture?.dispose()
    this.layerMeshes.delete(id)
  }

  /** Canvas text textures need alpha blending even at full opacity. */
  private applyTextMaterial(material: THREE.MeshBasicMaterial, layer: TextLayer) {
    material.transparent = true
    material.opacity = layer.opacity
    material.depthWrite = false
    material.alphaTest = 0.02
    material.needsUpdate = true
  }

  private createMeshEntry(
    layer: ImageLayer | TextLayer,
    stackIndex: number,
    ctx: PresetSceneContext,
    kind: 'image' | 'text',
  ): LayerMeshEntry {
    const material = kind === 'image'
      ? createImageLayerShaderMaterial(layer.opacity)
      : new THREE.MeshBasicMaterial(
        { transparent: true, opacity: layer.opacity, depthWrite: false, alphaTest: 0.02 },
      )

    const view = getViewPlaneSize(ctx.size)
    const geometry = new THREE.PlaneGeometry(view.width, view.height)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(0, 0, stackIndex * 0.02)

    this.sceneRef?.add(mesh)
    const entry: LayerMeshEntry = {
      mesh,
      material,
      texture: null,
      layerId: layer.id,
      kind,
      contentKey: null,
      planeWidth: 1,
      planeHeight: 1,
    }
    this.layerMeshes.set(layer.id, entry)
    return entry
  }

  private layerIsRenderable(layer: VisualizerLayer): boolean {
    if (!layer.visible) return false
    if (layer.type === 'specific') return false
    if (layer.type === 'image') return !!(layer as ImageLayer).imageUrl
    if (layer.type === 'text') return !!(layer as TextLayer).text.trim()
    if (layer.type === 'timer') return true
    return false
  }

  private reconcileLayers(layers: VisualizerLayer[], ctx: PresetSceneContext) {
    const wantedIds = new Set<string>()
    let stackIndex = 0

    for (const layer of layers) {
      if (!this.layerIsRenderable(layer)) continue

      wantedIds.add(layer.id)
      let entry = this.layerMeshes.get(layer.id)

      if (layer.type === 'image') {
        const img = layer as ImageLayer
        if (!entry) {
          entry = this.createMeshEntry(img, stackIndex, ctx, 'image')
          this.loadImageTexture(layer.id, img.imageUrl!, ctx)
        } else if (entry.contentKey !== img.imageUrl) {
          this.loadImageTexture(layer.id, img.imageUrl!, ctx)
        }
      } else if (layer.type === 'text') {
        const text = layer as TextLayer
        const key = textLayerContentKey(text)
        if (!entry) {
          entry = this.createMeshEntry(text, stackIndex, ctx, 'text')
          this.applyTextTexture(layer.id, text, ctx)
        } else if (entry.contentKey !== key) {
          this.applyTextTexture(layer.id, text, ctx)
        }
      }

      entry!.mesh.position.z = stackIndex * 0.02
      stackIndex += 1
    }

    for (const id of [...this.layerMeshes.keys()]) {
      if (!wantedIds.has(id)) this.disposeLayerEntry(id)
    }
  }

  private applyTransform(
    entry: LayerMeshEntry,
    layer: ImageLayer | TextLayer,
    ctx: PresetSceneContext,
    flipH = false,
    flipV = false,
    tint = '#ffffff',
  ) {
    const view = getViewPlaneSize(ctx.size)
    const z = entry.mesh.position.z
    entry.mesh.position.set(
      (layer.offsetX ?? 0) * view.width * 0.5,
      (layer.offsetY ?? 0) * view.height * 0.5,
      z,
    )
    entry.mesh.rotation.z = THREE.MathUtils.degToRad(layer.rotation ?? 0)
    entry.mesh.scale.set(flipH ? -1 : 1, flipV ? -1 : 1, 1)
    if (isImageLayerShaderMaterial(entry.material)) {
      entry.material.uniforms.color!.value.set(tint)
    } else {
      entry.material.color.set(tint)
    }
  }

  private fitImageLayer(entry: LayerMeshEntry, layer: ImageLayer, ctx: PresetSceneContext) {
    if (!entry.texture) return

    const view = getViewPlaneSize(ctx.size)
    const fit = imageLayerFit(layer)
    resetTextureFit(entry.texture)

    const prevGeometry = entry.mesh.geometry
    if (fit === 'cover') {
      const cover = computeCoverPlaneSize(
        entry.planeWidth,
        entry.planeHeight,
        view,
        layer.scale ?? 1,
      )
      entry.mesh.geometry = new THREE.PlaneGeometry(cover.width, cover.height)
    } else {
      const contain = computeContainPlaneSize(
        entry.planeWidth,
        entry.planeHeight,
        view,
        layer.scale ?? 1,
      )
      entry.mesh.geometry = new THREE.PlaneGeometry(contain.width, contain.height)
    }
    prevGeometry.dispose()

    if (isImageLayerShaderMaterial(entry.material)) {
      syncImageLayerShaderMaterial(
        entry.material,
        layer,
        ctx.audio.time,
        ctx.audio,
        ctx.settings.intensity,
      )
    } else {
      entry.material.transparent = layer.opacity < 1
    }
    this.applyTransform(entry, layer, ctx, layer.flipH, layer.flipV, layer.tint || '#ffffff')
  }

  private fitTextLayer(entry: LayerMeshEntry, layer: TextLayer, ctx: PresetSceneContext) {
    if (!entry.texture) return

    resetTextureFit(entry.texture)

    const view = getViewPlaneSize(ctx.size)
    const plane = computeTextPlaneSize(
      entry.planeWidth,
      entry.planeHeight,
      view,
      ctx.size.height,
      layer.fontSize,
      layer.scale ?? 1,
    )

    const prevGeometry = entry.mesh.geometry
    entry.mesh.geometry = new THREE.PlaneGeometry(plane.width, plane.height)
    prevGeometry.dispose()

    if (isImageLayerShaderMaterial(entry.material)) return
    this.applyTextMaterial(entry.material, layer)
    this.applyTransform(entry, layer, ctx)
  }

  private loadImageTexture(layerId: string, url: string, ctx: PresetSceneContext) {
    const entry = this.layerMeshes.get(layerId)
    if (!entry || entry.contentKey === url) return

    entry.contentKey = url
    const previousTexture = entry.texture

    loadUprightImageTexture(url)
      .then(({ texture, width, height }) => {
        if (entry.contentKey !== url) {
          texture.dispose()
          return
        }
        if (previousTexture && previousTexture !== texture) {
          previousTexture.dispose()
        }
        entry.texture = texture
        entry.planeWidth = width
        entry.planeHeight = height
        if (isImageLayerShaderMaterial(entry.material)) {
          entry.material.uniforms.map!.value = texture
          entry.material.needsUpdate = true
        } else {
          entry.material.map = texture
          entry.material.needsUpdate = true
        }

        const ctxNow = this.lastCtx
        if (!ctxNow) return
        const layer = ctxNow.settings.layers?.find(l => l.id === layerId) as ImageLayer | undefined
        if (layer) this.fitImageLayer(entry, layer, ctxNow)
      })
      .catch(() => {
        if (entry.contentKey === url) entry.contentKey = null
      })
  }

  private applyTextTexture(layerId: string, layer: TextLayer, ctx: PresetSceneContext) {
    const entry = this.layerMeshes.get(layerId)
    if (!entry) return

    const key = textLayerContentKey(layer)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    const previousTexture = entry.texture
    if (previousTexture) previousTexture.dispose()

    const { texture, width, height } = createTextLayerTexture({
      text: layer.text,
      color: layer.color,
      fontFamily: layer.fontFamily,
      fontWeight: layer.fontWeight,
      textAlign: layer.textAlign,
    })

    entry.texture = texture
    entry.planeWidth = width
    entry.planeHeight = height
    if (!isImageLayerShaderMaterial(entry.material)) {
      entry.material.map = texture
      entry.material.needsUpdate = true
    }
    this.fitTextLayer(entry, layer, ctx)
  }

  private refitAllLayers(ctx: PresetSceneContext) {
    for (const [layerId, entry] of this.layerMeshes) {
      const layer = ctx.settings.layers?.find(l => l.id === layerId)
      if (!layer || !entry.texture) continue
      if (layer.type === 'image') {
        this.fitImageLayer(entry, layer as ImageLayer, ctx)
      } else if (layer.type === 'text') {
        this.fitTextLayer(entry, layer as TextLayer, ctx)
      }
    }
  }

  private applyAllLayerVisuals(ctx: PresetSceneContext) {
    for (const layer of ctx.settings.layers ?? []) {
      const entry = this.layerMeshes.get(layer.id)
      if (!entry) continue

      entry.mesh.visible = this.layerIsRenderable(layer)

      if (layer.type === 'image') {
        const img = layer as ImageLayer
        if (isImageLayerShaderMaterial(entry.material)) {
          syncImageLayerShaderMaterial(
            entry.material,
            img,
            ctx.audio.time,
            ctx.audio,
            ctx.settings.intensity,
          )
        } else {
          entry.material.opacity = layer.opacity
          entry.material.transparent = layer.opacity < 1
        }
        if (entry.texture) {
          this.fitImageLayer(entry, img, ctx)
        } else {
          this.applyTransform(entry, img, ctx, img.flipH, img.flipV, img.tint || '#ffffff')
        }
      } else if (layer.type === 'text') {
        const text = layer as TextLayer
        if (!isImageLayerShaderMaterial(entry.material)) {
          this.applyTextMaterial(entry.material, text)
        }
        const key = textLayerContentKey(text)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyTextTexture(layer.id, text, ctx)
        } else {
          this.fitTextLayer(entry, text, ctx)
        }
      }
    }
  }

  setFrequencyData(data: Uint8Array, sampleRate = 44100, fftSize = 2048) {
    this.spectrum = { data, sampleRate, fftSize }
  }

  /** Motion from per-parameter audio + timeline modulation settings. */
  private applyLayerModulations(ctx: PresetSceneContext) {
    const { audio, settings, elapsed } = ctx
    const bands = settings.frequencyBands ?? []
    this.bandHitStore.update(bands, this.spectrum, performance.now(), settings.spectrumBandHalfWidthLog)
    const mix = settings.intensity * audio.intensity
    const view = getViewPlaneSize(ctx.size)

    for (const layer of ctx.settings.layers ?? []) {
      if (!this.layerIsRenderable(layer)) continue
      const entry = this.layerMeshes.get(layer.id)
      if (!entry) continue

      if (layer.type === 'specific') continue

      const deltas = computeLayerModulationDeltas(
        layer,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        bands,
        this.bandHitStore,
      )

      const styled = layer as ImageLayer | TextLikeLayer
      const baseX = (styled.offsetX ?? 0) * view.width * 0.5
      const baseY = (styled.offsetY ?? 0) * view.height * 0.5

      entry.mesh.position.set(
        baseX + deltas.offsetXAdd,
        baseY + deltas.offsetYAdd,
        entry.mesh.position.z,
      )
      entry.mesh.rotation.z = THREE.MathUtils.degToRad(
        (styled.rotation ?? 0) + deltas.rotationAddDeg,
      )

      const flipH = layer.type === 'image' ? (layer as ImageLayer).flipH : false
      const flipV = layer.type === 'image' ? (layer as ImageLayer).flipV : false
      const scaleMul = deltas.scaleMul * deltas.fontSizeMul
      entry.mesh.scale.set(
        (flipH ? -1 : 1) * scaleMul,
        (flipV ? -1 : 1) * scaleMul,
        1,
      )

      const opacity = Math.min(1, layer.opacity + deltas.opacityAdd)
      if (layer.type === 'image' && isImageLayerShaderMaterial(entry.material)) {
        const img = layer as ImageLayer
        entry.material.uniforms.opacity!.value = opacity
        entry.material.transparent = opacity < 1 || (img.filmGrain ?? 0) > 0.001
        syncImageLayerShaderMaterial(
          entry.material,
          { ...img, opacity },
          ctx.audio.time,
          ctx.audio,
          settings.intensity,
        )
      } else {
        entry.material.opacity = opacity
        if (layer.type === 'image') {
          entry.material.transparent = opacity < 1
        }
      }
    }
  }

  update(ctx: PresetSceneContext, _dt: number) {
    this.lastCtx = ctx
    const layers = ctx.settings.layers ?? []
    const structSig = this.layerStructureSignatureOf(layers)
    const vpKey = `${ctx.size.width}x${ctx.size.height}`

    if (structSig !== this.layerStructureSignature) {
      this.layerStructureSignature = structSig
      this.reconcileLayers(layers, ctx)
      this.applyAllLayerVisuals(ctx)
    } else {
      this.applyAllLayerVisuals(ctx)
    }

    this.applyLayerModulations(ctx)
    this.applyBackground(ctx)

    if (vpKey !== this.viewportKey) {
      this.viewportKey = vpKey
      this.refitAllLayers(ctx)
    }
  }

  private layerStructureSignatureOf(layers: VisualizerLayer[]) {
    return layers.map((l) => {
      if (l.type === 'image') {
        const img = l as ImageLayer
        return `${l.id}:image:${l.visible}:${img.imageUrl ?? ''}`
      }
      return `${l.id}:text:${l.visible}`
    }).join('|')
  }

  onResize(size: EngineSize) {
    if (!this.lastCtx) return
    this.lastCtx = { ...this.lastCtx, size }
    this.refitAllLayers(this.lastCtx)
  }

  onSettingsChange(settings: import('~/types/visualizer').VisualizerSettings) {
    if (!this.lastCtx) return
    this.lastCtx = { ...this.lastCtx, settings }
    this.syncLayers(settings.layers ?? [], this.lastCtx)
  }

  dispose() {
    for (const id of [...this.layerMeshes.keys()]) {
      this.disposeLayerEntry(id)
    }
  }
}
