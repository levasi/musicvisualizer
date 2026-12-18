import {
  DocsCallout,
  DocsCode,
  DocsH1,
  DocsH2,
  DocsH3,
  DocsInlineCode,
  DocsLead,
  DocsLi,
  DocsLink,
  DocsP,
  DocsStrong,
  DocsTable,
  DocsUl,
} from '@/components/docs/DocsProse/DocsProse'

export function EmbedArticle() {
  return (
    <>
      <DocsH1>Embed</DocsH1>
      <DocsLead>
        Host a live visualizer in an iframe. Configure it with query params, then control playback
        from the parent page with <DocsInlineCode>postMessage</DocsInlineCode>.
      </DocsLead>

      <DocsH2 id="iframe">iframe</DocsH2>
      <DocsCode>{`<iframe
  src="https://musicvisualizer-one.vercel.app/embed/visualizer?preset=bars&bg=%230a0a0f"
  width="100%"
  height="500"
  allow="autoplay"
></iframe>`}</DocsCode>
      <DocsP>
        Try the parent demo at <DocsLink href="/embed-demo">/embed-demo</DocsLink>.
      </DocsP>

      <DocsH2 id="query">Query parameters</DocsH2>
      <DocsTable
        headers={['Param', 'Effect']}
        rows={[
          ['preset', 'Visualizer preset id'],
          ['audio / audioUrl', 'Track URL'],
          ['primary / secondary', 'Hex colors (with or without #)'],
          ['bg', 'Background color'],
          ['sensitivity / smoothing / glow / intensity', 'Numeric visualizer settings'],
          ['particles', 'Particle count'],
          ['aspect', '9:16, 16:9, or 1:1'],
          ['mode', 'Render mode (webgl or canvas)'],
          ['embed', 'Embed display mode'],
          ['artwork', 'Artwork image URL'],
        ]}
      />

      <DocsH2 id="postmessage">postMessage</DocsH2>
      <DocsH3>Parent → iframe</DocsH3>
      <DocsP>
        Messages must set <DocsInlineCode>source: &apos;music-visualizer-parent&apos;</DocsInlineCode>.
      </DocsP>
      <DocsCode>{`iframe.contentWindow.postMessage({
  source: 'music-visualizer-parent',
  type: 'play',
}, '*')`}</DocsCode>
      <DocsTable
        headers={['type', 'payload']}
        rows={[
          ['play / pause / restart', '—'],
          ['changePreset', 'preset string'],
          ['updateSettings', 'partial settings object'],
          ['loadAudio', 'url'],
          ['loadImage', 'url'],
          ['setIntensity', 'value number'],
        ]}
      />
      <DocsH3>iframe → parent</DocsH3>
      <DocsP>
        Events use <DocsInlineCode>source: &apos;music-visualizer&apos;</DocsInlineCode>: ready,
        playing, paused, timeupdate, ended.
      </DocsP>
    </>
  )
}

export function EngineArticle() {
  return (
    <>
      <DocsH1>Visual engine</DocsH1>
      <DocsLead>
        The studio preview is a PixiJS WebGL compositor. Three.js is used only for 3D layers inside
        that stage. A 2D canvas path remains as fallback.
      </DocsLead>

      <DocsH2 id="pipeline">Pipeline</DocsH2>
      <DocsP>
        <DocsInlineCode>MusicVisualizer</DocsInlineCode> loads{' '}
        <DocsInlineCode>VisualizerPixi</DocsInlineCode> when{' '}
        <DocsInlineCode>settings.renderMode === &apos;webgl&apos;</DocsInlineCode>. That constructs{' '}
        <DocsInlineCode>PixiVisualEngine</DocsInlineCode> and{' '}
        <DocsInlineCode>PixiLayerCompositor</DocsInlineCode>, which draws every layer each frame from
        the current audio analysis.
      </DocsP>
      <DocsTable
        headers={['Module', 'Role']}
        rows={[
          ['engine/pixi/PixiVisualEngine.ts', 'Stage, ticker, resize, export hooks'],
          ['engine/pixi/PixiLayerCompositor.ts', 'Layer stack, filters, video sync'],
          ['engine/pixi/PixiCircularSpectrum.ts', 'Circular bars layers (FFT)'],
          ['engine/pixi/PixiWaveformRenderer.ts', 'Waveform layers (frequency spectrum)'],
          ['engine/pixi/PixiObject3DRenderer.ts', 'Object3D / 3D text templates into a Pixi texture'],
          ['engine/pixi/PixiShaderLayerRenderer.ts', 'GLSL preset layers'],
          ['engine/export/', 'MediaRecorder capture and Remotion bake helpers'],
        ]}
      />

      <DocsH2 id="adding-a-layer">Adding a Pixi layer</DocsH2>
      <DocsP>
        New compositor layers follow one checklist. Types and factories live in{' '}
        <DocsInlineCode>types/layers.ts</DocsInlineCode>; modulation keys in{' '}
        <DocsInlineCode>types/layerParamModulation.ts</DocsInlineCode>; load/save via{' '}
        <DocsInlineCode>normalizeLayer</DocsInlineCode> in{' '}
        <DocsInlineCode>features/project/projectSettings.ts</DocsInlineCode>; reset baselines in{' '}
        <DocsInlineCode>layers/shared/layerResetBaseline.ts</DocsInlineCode>; editor insert through{' '}
        <DocsInlineCode>AddLayerDialog</DocsInlineCode> + <DocsInlineCode>LayersPanel</DocsInlineCode>{' '}
        and a dedicated <DocsInlineCode>*LayerSettings</DocsInlineCode> panel; drawing through a Pixi
        renderer owned by <DocsInlineCode>PixiLayerCompositor</DocsInlineCode>. Preview and Remotion
        share that path — reuse FFT or waveform bake data unless the layer needs a new buffer.
      </DocsP>
      <DocsP>
        Use Circular bars (FFT) and Waveform (time-domain) as references. Contributor detail:{' '}
        <DocsInlineCode>docs/ADDING_A_LAYER.md</DocsInlineCode>.
      </DocsP>

      <DocsH2 id="three">Where Three.js still runs</DocsH2>
      <DocsUl>
        <DocsLi>3D text and Object3D layers inside the compositor</DocsLi>
        <DocsLi>Homepage wavetable hero background</DocsLi>
      </DocsUl>

      <DocsH2 id="video-sync">Video layer sync</DocsH2>
      <DocsP>
        Clips load through <DocsInlineCode>loadPixiVideoSource</DocsInlineCode> as HTML video
        textures. When sync-to-audio is on, the compositor seeks the element to the track clock and
        matches play/pause.
      </DocsP>

      <DocsH2 id="fallback">Canvas fallback</DocsH2>
      <DocsP>
        If render mode is not webgl, <DocsInlineCode>VisualizerCanvas</DocsInlineCode> draws legacy
        presets (bars, waveform, particles). Embed query <DocsInlineCode>mode</DocsInlineCode> can
        select this path.
      </DocsP>
    </>
  )
}

export function ApiArticle() {
  return (
    <>
      <DocsH1>HTTP API</DocsH1>
      <DocsLead>Next.js route handlers under <DocsInlineCode>/api</DocsInlineCode>. Project and template writes require a session cookie.</DocsLead>

      <DocsH2 id="auth">Auth</DocsH2>
      <DocsTable
        headers={['Route', 'Methods', 'Purpose']}
        rows={[
          ['/api/auth/google', 'GET', 'Start Google OAuth'],
          ['/api/auth/google/callback', 'GET', 'Finish OAuth, set session'],
          ['/api/auth/me', 'GET', 'Current user, isAdmin, Google configured'],
          ['/api/auth/logout', 'POST', 'Clear session'],
        ]}
      />

      <DocsH2 id="projects">Projects & templates</DocsH2>
      <DocsTable
        headers={['Route', 'Methods', 'Purpose']}
        rows={[
          ['/api/projects', 'GET, POST', 'List / create account projects'],
          ['/api/projects/[id]', 'GET, PUT, PATCH, DELETE', 'Load, update, rename, delete'],
          ['/api/templates', 'GET, POST', 'User templates; POST may publish (admin)'],
          ['/api/templates/[id]', 'GET, PUT, DELETE', 'User template CRUD'],
          ['/api/catalog/templates', 'GET', 'Public published catalog'],
          ['/api/catalog/templates/[id]', 'GET', 'One catalog template'],
          ['/api/catalog/builtin', 'GET', 'Builtin gallery list'],
          ['/api/catalog/builtin/[id]', 'GET, PUT, DELETE', 'Load / override / hide builtin'],
        ]}
      />

      <DocsH2 id="media-libraries">Media libraries</DocsH2>
      <DocsTable
        headers={['Route', 'Methods', 'Purpose']}
        rows={[
          ['/api/shader-presets', 'GET, POST', 'List public; create admin'],
          ['/api/shader-presets/[id]', 'GET, PATCH, DELETE', 'One preset'],
          ['/api/object3d-templates', 'GET, POST', 'List; create admin'],
          ['/api/object3d-templates/[id]', 'GET, PATCH, DELETE', 'One 3D template'],
          ['/api/object3d-templates/upload', 'POST', 'Admin GLB/GLTF upload'],
        ]}
      />

      <DocsH2 id="other">Other</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsInlineCode>/api/export</DocsInlineCode> POST — returns 501 (cloud render not wired).
        </DocsLi>
        <DocsLi>
          <DocsInlineCode>/api/dev/wavetable-defaults</DocsInlineCode> POST — development only.
        </DocsLi>
      </DocsUl>
      <DocsCallout title="Sessions">
        Auth uses an httpOnly JWT cookie signed with <DocsInlineCode>AUTH_SECRET</DocsInlineCode>.
        Unauthenticated project routes respond 401.
      </DocsCallout>
    </>
  )
}

export function AdminArticle() {
  return (
    <>
      <DocsH1>Admin studios</DocsH1>
      <DocsLead>
        Two desktop tools for building reusable media: GLSL shader presets and Object 3D templates.
        Both require an admin session.
      </DocsLead>

      <DocsH2 id="who">Who is admin</DocsH2>
      <DocsP>
        The server sets <DocsInlineCode>isAdmin</DocsInlineCode> from{' '}
        <DocsInlineCode>ADMIN_EMAILS</DocsInlineCode> (comma-separated) plus a designated design-system
        operator email. <DocsLink href="/api/auth/me">/api/auth/me</DocsLink> exposes the flag to the
        client. Non-admins see “Not authorized” on the studio routes.
      </DocsP>

      <DocsH2 id="shaders">Shader studio</DocsH2>
      <DocsP>
        <DocsInlineCode>/admin/shaders</DocsInlineCode> — write GLSL, bind uniforms, preview against
        audio, and save to <DocsInlineCode>/api/shader-presets</DocsInlineCode>. Editors pick these
        presets when adding a Shader layer.
      </DocsP>

      <DocsH2 id="object3d">Object 3D studio</DocsH2>
      <DocsP>
        <DocsInlineCode>/admin/3d</DocsInlineCode> — create templates from uploaded GLB/GLTF or from
        code scenes, expose options (color, etc.), and save to{' '}
        <DocsInlineCode>/api/object3d-templates</DocsInlineCode>. Uploads go to Vercel Blob when{' '}
        <DocsInlineCode>BLOB_READ_WRITE_TOKEN</DocsInlineCode> is set, otherwise{' '}
        <DocsInlineCode>public/uploads</DocsInlineCode> in local dev.
      </DocsP>
    </>
  )
}

export function ArchitectureArticle() {
  return (
    <>
      <DocsH1>Architecture</DocsH1>
      <DocsLead>One Next.js app: App Router pages, route handlers, Postgres, Pixi in the browser.</DocsLead>

      <DocsH2 id="stack">Stack</DocsH2>
      <DocsTable
        headers={['Layer', 'Tools']}
        rows={[
          ['App', 'Next.js 15, React 19, TypeScript, Tailwind v4, shadcn/ui'],
          ['Visuals', 'PixiJS 8, pixi-filters, Three.js (3D layers + home hero)'],
          ['Audio', 'Web Audio API, Essentia.js worker'],
          ['Export', 'Remotion web renderer, MediaRecorder fallback'],
          ['Backend', 'Route handlers, Postgres (Neon; PGlite locally), Vercel Blob, jose JWT, Google OAuth'],
        ]}
      />

      <DocsH2 id="tree">Source tree</DocsH2>
      <DocsCode>{`app/                  Pages and API routes
components/editor/    Studio chrome and tour
components/visualizer MusicVisualizer, layers, player
components/admin/     Shader and Object3D studios
engine/pixi/          WebGL compositor
lib/hooks/            Analyzer, projects, export
lib/server/           Postgres, files, sessions, catalog
types/                Layers, visualizer, export
utils/                Assets, modulation, templates
content/templates/    Builtin JSON templates`}</DocsCode>

      <DocsH2 id="persistence">Persistence</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Postgres</DocsStrong> — users, projects, templates, catalog, shader presets,
          object3d templates. Neon in Production/Preview, PGlite in{' '}
          <DocsInlineCode>data/pglite</DocsInlineCode> locally. Schema changes are versioned
          migrations in <DocsInlineCode>lib/server/migrations.ts</DocsInlineCode>.
        </DocsLi>
        <DocsLi>
          <DocsStrong>Project files</DocsStrong> — private Vercel Blob store (local:{' '}
          <DocsInlineCode>data/files</DocsInlineCode>), served by{' '}
          <DocsInlineCode>/api/files</DocsInlineCode> to the owner, or to anyone for published and
          built-in templates. Images are converted to WebP once, on upload; unused files are cleaned
          up a day after their last use.
        </DocsLi>
        <DocsLi>
          <DocsStrong>localStorage</DocsStrong> — tour seen, spectrum / thirds / snap prefs, last
          project id, export settings.
        </DocsLi>
      </DocsUl>

      <DocsH2 id="env">Environment</DocsH2>
      <DocsTable
        headers={['Variable', 'Purpose']}
        rows={[
          ['AUTH_SECRET', 'JWT signing key (min 16 chars in production)'],
          ['GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET', 'OAuth'],
          ['ADMIN_EMAILS', 'Extra admin emails, comma-separated'],
          ['DATABASE_URL', 'Neon Postgres (Production/Preview); local dev uses PGlite in data/pglite'],
          ['FILES_READ_WRITE_TOKEN', 'Private Vercel Blob store for project files; local dev uses data/files'],
          ['BLOB_READ_WRITE_TOKEN', 'Public Vercel Blob store for 3D uploads'],
          ['VERCEL', 'Set by the platform; requires DATABASE_URL and FILES_READ_WRITE_TOKEN'],
        ]}
      />
      <DocsP>
        OAuth callback is <DocsInlineCode>{'{origin}'}/api/auth/google/callback</DocsInlineCode>.
        Register both local and production URIs in Google Cloud.
      </DocsP>
    </>
  )
}
