export const FEATURE_HIGHLIGHTS = [
  {
    title: 'Audio Reactive',
    description: 'React to every beat and frequency.',
    icon: 'waveform' as const,
  },
  {
    title: 'Easy to Customize',
    description: 'Drag, drop and make it your own.',
    icon: 'sliders' as const,
  },
  {
    title: 'High Quality Export',
    description: 'Export in 4K, MP4 or GIF formats.',
    icon: 'download' as const,
  },
  {
    title: 'Works Everywhere',
    description: 'Web based. No downloads required.',
    icon: 'globe' as const,
  },
] as const

export const WHY_CREATORS = [
  {
    title: 'Built for creators',
    description:
      'Layer compositing, frequency bands, and cinematic presets designed for music videos and social content.',
  },
  {
    title: 'Real-time preview',
    description:
      'Hear your track and see every parameter change instantly—no waiting for renders while you tweak.',
  },
  {
    title: 'Embed anywhere',
    description:
      'Publish interactive players or export WebM videos ready for YouTube, TikTok, and streaming overlays.',
  },
] as const

export const HOW_IT_WORKS = [
  {
    step: 1,
    title: 'Upload your music',
    description: 'Drag & drop your audio file or pick a demo track to start visualizing immediately.',
  },
  {
    step: 2,
    title: 'Choose a template',
    description: 'Pick a cinematic preset or start from a blank canvas with full layer control.',
  },
  {
    step: 3,
    title: 'Customize & animate',
    description: 'Edit colors, shapes, text layers, and sync motion to kick, snare, and frequency bands.',
  },
  {
    step: 4,
    title: 'Export & share',
    description: 'Export in high quality and share your creation—or embed the live player anywhere.',
  },
] as const

export const TESTIMONIALS = [
  {
    quote:
      'I shipped a full music video visual in an afternoon. The frequency controls are insanely precise.',
    author: 'Maya Chen',
    role: 'Electronic producer',
  },
  {
    quote:
      'Finally a visualizer that feels like a creative tool, not a toy. The templates are gorgeous out of the box.',
    author: 'Jordan Ellis',
    role: 'Content creator',
  },
  {
    quote:
      'Our label uses it for release teasers. Export quality is crisp and the embed player just works.',
    author: 'Studio North',
    role: 'Independent label',
  },
] as const

export const FAQ_ITEMS = [
  {
    question: 'What audio formats are supported?',
    answer:
      'Upload MP3, WAV, FLAC, or OGG. The editor analyzes your track in the browser using the Web Audio API—nothing leaves your machine unless you save to the cloud.',
  },
  {
    question: 'Can I export videos for social media?',
    answer:
      'Yes. Export synced WebM video from the editor. Presets are tuned for 16:9 and vertical-friendly aspect ratios.',
  },
  {
    question: 'Do I need to install anything?',
    answer:
      'No. Music Visualizer runs entirely in your browser. Create an account to sync projects across devices.',
  },
  {
    question: 'Can I use my own images and logos?',
    answer:
      'Absolutely. Add image layers, text layers, and tune each layer’s response to bass, mids, treble, and more.',
  },
] as const

export const COMMUNITY_CREATIONS = [
  {
    id: 'lost-echo',
    title: 'Lost in the Echo',
    author: 'EchoArtist',
    description: 'Neon triangle pulse with layered particle trails synced to the drop.',
    stats: { likes: '2.5K', comments: 320, views: '18.7K' },
    previewClass: 'bg-gradient-to-br from-violet-600 via-fuchsia-700 to-indigo-950',
  },
  {
    id: 'midnight-drive',
    title: 'Midnight Drive',
    author: 'Luna Beats',
    description: 'Retro synthwave gradients with lyric-style text layers.',
    stats: { likes: '1.8K', comments: 142, views: '9.2K' },
    previewClass: 'bg-gradient-to-br from-orange-500 via-rose-600 to-purple-900',
  },
] as const
