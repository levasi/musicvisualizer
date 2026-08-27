export interface DocsNavItem {
  slug: string
  href: string
  title: string
  description: string
}

export interface DocsNavGroup {
  title: string
  items: DocsNavItem[]
}

export const DOCS_OVERVIEW: DocsNavItem = {
  slug: '',
  href: '/docs',
  title: 'Overview',
  description: 'What Music Visualizer is and how the pieces fit together.',
}

export const DOCS_NAV: DocsNavGroup[] = [
  {
    title: 'Get started',
    items: [
      DOCS_OVERVIEW,
      {
        slug: 'getting-started',
        href: '/docs/getting-started',
        title: 'Getting started',
        description: 'Open the studio, pick a template, and make a first visual.',
      },
    ],
  },
  {
    title: 'Studio',
    items: [
      {
        slug: 'editor',
        href: '/docs/editor',
        title: 'Editor',
        description: 'Header, sidebar, canvas, playback, and the first-visit tour.',
      },
      {
        slug: 'layers',
        href: '/docs/layers',
        title: 'Layers',
        description: 'Image, video, text, shaders, 3D, and how stacking works.',
      },
      {
        slug: 'audio',
        href: '/docs/audio',
        title: 'Audio & reactivity',
        description: 'Tracks, spectrum bands, and parameter modulation.',
      },
      {
        slug: 'export',
        href: '/docs/export',
        title: 'Export',
        description: 'Platform presets, formats, and browser rendering.',
      },
      {
        slug: 'projects',
        href: '/docs/projects',
        title: 'Projects & templates',
        description: 'Saving work, gallery templates, and catalog publishing.',
      },
    ],
  },
  {
    title: 'Integrate',
    items: [
      {
        slug: 'embed',
        href: '/docs/embed',
        title: 'Embed',
        description: 'iframe query params and the postMessage control API.',
      },
    ],
  },
  {
    title: 'Reference',
    items: [
      {
        slug: 'engine',
        href: '/docs/engine',
        title: 'Visual engine',
        description: 'Pixi compositing, Three.js 3D layers, and canvas fallback.',
      },
      {
        slug: 'api',
        href: '/docs/api',
        title: 'HTTP API',
        description: 'Auth, projects, templates, shaders, and 3D presets.',
      },
      {
        slug: 'admin',
        href: '/docs/admin',
        title: 'Admin studios',
        description: 'Shader library and Object 3D template tools.',
      },
      {
        slug: 'architecture',
        href: '/docs/architecture',
        title: 'Architecture',
        description: 'Stack, routes, persistence, and environment variables.',
      },
    ],
  },
]

export const DOCS_PAGES: DocsNavItem[] = DOCS_NAV.flatMap((group) => group.items)

export function getDocsPage(slug: string): DocsNavItem | undefined {
  return DOCS_PAGES.find((page) => page.slug === slug)
}

export function getDocsNeighbors(slug: string): {
  previous: DocsNavItem | null
  next: DocsNavItem | null
} {
  const index = DOCS_PAGES.findIndex((page) => page.slug === slug)
  if (index < 0) return { previous: null, next: null }
  return {
    previous: DOCS_PAGES[index - 1] ?? null,
    next: DOCS_PAGES[index + 1] ?? null,
  }
}
