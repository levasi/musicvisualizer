import type { CassetteLayer, ImageLayer, ShaderLayer, VideoLayer, VisualizerLayer } from '~/types/layers'

/** Key that changes only when layers are added, removed, reordered, hidden or swap media. */
export function layerStructureSignature(layers: VisualizerLayer[]) {
  return layers
    .map((l) => {
      if (l.type === 'image') {
        const img = l as ImageLayer
        return `${l.id}:image:${l.visible}:${img.imageUrl ?? ''}`
      }
      if (l.type === 'video') {
        const video = l as VideoLayer
        return `${l.id}:video:${l.visible}:${video.videoUrl ?? ''}`
      }
      if (l.type === 'timer') {
        return `${l.id}:timer:${l.visible}`
      }
      if (l.type === 'specific') {
        return `${l.id}:specific:${l.visible}`
      }
      if (l.type === 'circularBars') {
        return `${l.id}:circularBars:${l.visible}`
      }
      if (l.type === 'waveform') {
        return `${l.id}:waveform:${l.visible}`
      }
      if (l.type === 'stereoTrace') {
        return `${l.id}:stereoTrace:${l.visible}`
      }
      if (l.type === 'snow') {
        return `${l.id}:snow:${l.visible}`
      }
      if (l.type === 'discoLights') {
        return `${l.id}:discoLights:${l.visible}`
      }
      if (l.type === 'mist') {
        return `${l.id}:mist:${l.visible}`
      }
      if (l.type === 'mist3d') {
        return `${l.id}:mist3d:${l.visible}`
      }
      if (l.type === 'lights3d') {
        return `${l.id}:lights3d:${l.visible}`
      }
      if (l.type === 'stars') {
        return `${l.id}:stars:${l.visible}`
      }
      if (l.type === 'spectrogram') {
        return `${l.id}:spectrogram:${l.visible}`
      }
      if (l.type === 'cassette') {
        const cassette = l as CassetteLayer
        return `${l.id}:cassette:${l.visible}:${cassette.styleId}`
      }
      if (l.type === 'color') {
        return `${l.id}:color:${l.visible}`
      }
      if (l.type === 'shape') {
        return `${l.id}:shape:${l.visible}`
      }
      if (l.type === 'object3d') {
        return `${l.id}:${l.type}:${l.visible}`
      }
      if (l.type === 'shader') {
        const shader = l as ShaderLayer
        return `${l.id}:shader:${l.visible}:${shader.presetId}`
      }
      return `${l.id}:text:${l.visible}`
    })
    .join('|')
}
