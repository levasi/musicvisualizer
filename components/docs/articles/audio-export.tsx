import {
  DocsCallout,
  DocsH1,
  DocsH2,
  DocsInlineCode,
  DocsLead,
  DocsLi,
  DocsLink,
  DocsP,
  DocsStrong,
  DocsTable,
  DocsUl,
} from '@/components/docs/DocsProse/DocsProse'
import { copy } from '@/content/copy'

export function AudioArticle() {
  return (
    <>
      <DocsH1>Audio & reactivity</DocsH1>
      <DocsLead>
        The soundtrack is analyzed in real time. Frequency bands and MIR signals drive layer motion
        so the picture stays locked to the music.
      </DocsLead>

      <DocsH2 id="loading-audio">Loading audio</DocsH2>
      <DocsP>
        Use the Audio sidebar to pick a demo track or upload MP3, WAV, or OGG. The player at the
        bottom plays, pauses, scrubs, loops, and sets volume. If a project has no file of its own,
        the studio loads a curated demo so the canvas is never silent.
      </DocsP>
      <DocsP>
        Project BPM can be set manually. <DocsInlineCode>0</DocsInlineCode> means auto-detect from
        the analyzer.
      </DocsP>

      <DocsH2 id="spectrum">Frequency spectrum</DocsH2>
      <DocsP>
        The graph under the player shows live FFT energy. You place named bands (kick, snare,
        hi-hat, custom ranges). Each band produces a short hit pulse when energy crosses it. Those
        band IDs are what layer audio bindings subscribe to.
      </DocsP>
      <DocsP>
        Toggle the graph from the right canvas rail. Visibility is stored as{' '}
        <DocsInlineCode>musicvisualizer:spectrum-panel-visible</DocsInlineCode>.
      </DocsP>

      <DocsH2 id="signals">Analyzer signals</DocsH2>
      <DocsTable
        headers={['Source', 'Signals']}
        rows={[
          ['Web Audio FFT', 'volume, bass, mids, treble, transients'],
          ['Beat detector', 'kick / snare / hi-hat hits, BPM, bar phase, beat pulse'],
          [
            'Essentia.js worker',
            'Optional MIR (centroid, rolloff, onset, vocals / energy / mood fusion)',
          ],
        ]}
      />

      <DocsH2 id="binding">Binding a layer</DocsH2>
      <DocsUl>
        <DocsLi>Select a layer and open a modulatable control (the modulation button).</DocsLi>
        <DocsLi>Enable audio, choose drives (spectrum band IDs), set amount and easing.</DocsLi>
        <DocsLi>Play the track — the parameter should move with those bands.</DocsLi>
      </DocsUl>
      <DocsCallout title="Two animation systems">
        Newer projects use <DocsInlineCode>paramModulations</DocsInlineCode>. Older layers may still
        have <DocsInlineCode>audioAnimation</DocsInlineCode> on scale, position, rotation, and
        opacity. Both are applied by the compositor.
      </DocsCallout>
    </>
  )
}

export function ExportArticle() {
  return (
    <>
      <DocsH1>Export</DocsH1>
      <DocsLead>Render the composition to a video file in the browser.</DocsLead>

      <DocsH2 id="presets">Platform presets</DocsH2>
      <DocsTable
        headers={['Preset', 'Typical use']}
        rows={[
          ['Custom', 'Keep the project aspect ratio and your chosen resolution'],
          ['YouTube', 'Landscape delivery'],
          ['TikTok', 'Vertical 9:16'],
          ['Instagram feed', 'Square 1:1'],
          ['Instagram stories', 'Vertical 9:16'],
        ]}
      />

      <DocsH2 id="options">Options</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Format</DocsStrong> — MP4 or WebM
        </DocsLi>
        <DocsLi>
          <DocsStrong>Resolution</DocsStrong> — 720p, 1080p, 4K
        </DocsLi>
        <DocsLi>
          <DocsStrong>Frame rate</DocsStrong> — 24, 30, or 60
        </DocsLi>
        <DocsLi>
          <DocsStrong>Quality</DocsStrong> — fast, balanced, high
        </DocsLi>
        <DocsLi>
          <DocsStrong>Trim</DocsStrong> — start and end in seconds
        </DocsLi>
        <DocsLi>
          <DocsStrong>Destination</DocsStrong> — {copy.editor.export.downloadsFolder} folder or a
          file-picker handle
        </DocsLi>
      </DocsUl>

      <DocsH2 id="how-it-renders">How it renders</DocsH2>
      <DocsP>
        WebGL (Pixi) projects prefer <DocsStrong>Remotion on the web</DocsStrong> (
        <DocsInlineCode>@remotion/web-renderer</DocsInlineCode>
        ). Legacy canvas mode uses <DocsStrong>MediaRecorder</DocsStrong> on a captured stream.
        Cloud / Lambda export is not wired; {copy.common.export} in the header stays on browser
        render.
      </DocsP>
      <DocsP>
        Last-used form values persist in <DocsInlineCode>mv-export-settings-v1</DocsInlineCode>.
        Recent files are listed from <DocsInlineCode>mv-export-history-v1</DocsInlineCode>.
      </DocsP>
    </>
  )
}

export function ProjectsArticle() {
  return (
    <>
      <DocsH1>Projects & templates</DocsH1>
      <DocsLead>Save work to your account, fork gallery templates, and publish catalog items.</DocsLead>

      <DocsH2 id="projects">Projects</DocsH2>
      <DocsP>
        Signed-in saves go to Postgres through <DocsInlineCode>/api/projects</DocsInlineCode>. A
        project stores visualizer settings, layer stack and metadata; its audio, images and video
        are stored once as private files (images as WebP) and reused by every save. The last opened id is remembered per user in localStorage.
      </DocsP>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Save</DocsStrong> — update the current project (or prompt login).
        </DocsLi>
        <DocsLi>
          <DocsStrong>Save as</DocsStrong> — copy under a new name.
        </DocsLi>
        <DocsLi>
          <DocsStrong>New</DocsStrong> — empty studio with the default demo track.
        </DocsLi>
      </DocsUl>

      <DocsH2 id="templates">Templates</DocsH2>
      <DocsTable
        headers={['Kind', 'How you open it']}
        rows={[
          [
            'Builtin',
            <>
              JSON in <DocsInlineCode>content/templates/</DocsInlineCode>, e.g.{' '}
              <DocsInlineCode>?template=white-snow</DocsInlineCode>
            </>,
          ],
          ['Your templates', 'Saved with kind template from the project menu (when available)'],
          [
            'Catalog',
            <>
              Published rows from <DocsInlineCode>/api/catalog/templates</DocsInlineCode>
            </>,
          ],
        ]}
      />
      <DocsP>
        The homepage gallery merges builtin, published catalog, and (when logged in) your templates.
        Admins can hide or override builtins and publish a project as a catalog template.
      </DocsP>

      <DocsH2 id="assets">Assets</DocsH2>
      <DocsP>
        Images, video, and audio are stored as project assets (base64 in the project payload). When
        a catalog template is served, assets are inlined into settings URLs so the editor can load
        them without a separate file fetch.
      </DocsP>
    </>
  )
}
