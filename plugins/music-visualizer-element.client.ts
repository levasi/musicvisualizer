/**
 * Registers <music-visualizer> as a Web Component for plain HTML / React embeds.
 * Loads the full Nuxt app chunk in production; for MVP exposes a thin wrapper
 * that hosts an iframe pointing to /embed/visualizer (most reliable cross-framework).
 */
export default defineNuxtPlugin(() => {
  if (!import.meta.client || customElements.get('music-visualizer')) return

  class MusicVisualizerElement extends HTMLElement {
    private iframe: HTMLIFrameElement | null = null

    static get observedAttributes() {
      return ['preset', 'audio', 'autoplay', 'primary', 'bg', 'sensitivity']
    }

    connectedCallback() {
      const preset = this.getAttribute('preset') ?? 'circular'
      const audio = this.getAttribute('audio') ?? ''
      const autoplay = this.getAttribute('autoplay') === 'true' ? 'true' : 'false'
      const primary = this.getAttribute('primary')?.replace('#', '') ?? ''
      const bg = this.getAttribute('bg')?.replace('#', '') ?? ''
      const sensitivity = this.getAttribute('sensitivity') ?? ''

      const params = new URLSearchParams({ preset, autoplay })
      if (audio) params.set('audio', audio)
      if (primary) params.set('primary', primary)
      if (bg) params.set('bg', bg.startsWith('#') ? bg : `#${bg}`)
      if (sensitivity) params.set('sensitivity', sensitivity)

      this.iframe = document.createElement('iframe')
      this.iframe.src = `/embed/visualizer?${params.toString()}`
      this.iframe.style.cssText = 'width:100%;height:100%;border:0;display:block;'
      this.iframe.setAttribute('allow', 'autoplay')
      this.style.display = 'block'
      this.style.width = this.style.width || '100%'
      this.style.height = this.style.height || '400px'
      this.appendChild(this.iframe)
    }

    disconnectedCallback() {
      this.iframe?.remove()
      this.iframe = null
    }
  }

  customElements.define('music-visualizer', MusicVisualizerElement)
})
