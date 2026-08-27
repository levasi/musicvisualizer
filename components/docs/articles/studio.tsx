import {
  DocsCallout,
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
} from '@/components/docs/DocsProse'

export function EditorArticle() {
  return (
    <>
      <DocsH1>Editor</DocsH1>
      <DocsLead>
        The studio at <DocsInlineCode>/editor</DocsInlineCode> is a desktop layout: header, left
        sidebar, canvas, and playback chrome.
      </DocsLead>

      <DocsH2 id="layout">Layout</DocsH2>
      <DocsTable
        headers={['Region', 'Role']}
        rows={[
          ['Header', 'Project menu, save, tour help, sign in'],
          ['Sidebar rail', 'Layers, Audio, Export (Effects / Elements / Text are placeholders)'],
          ['Canvas', 'Live Pixi preview with aspect-ratio and overlay tools'],
          ['Playback', 'Play, scrub, loop, volume, and the frequency spectrum'],
        ]}
      />

      <DocsH2 id="header">Header</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Project menu</DocsStrong> — new, open, rename, delete, save as.
        </DocsLi>
        <DocsLi>
          <DocsStrong>Save</DocsStrong> — writes the current project for a signed-in user. Guests are
          sent to login.
        </DocsLi>
        <DocsLi>
          <DocsStrong>Help</DocsStrong> — replays the interface tour.
        </DocsLi>
      </DocsUl>

      <DocsH2 id="sidebar">Sidebar</DocsH2>
      <DocsH3>Layers</DocsH3>
      <DocsP>
        Layer list, visibility, lock, reorder, and the add dialog. Expanded rows hold type-specific
        settings. See <DocsLink href="/docs/layers">Layers</DocsLink>.
      </DocsP>
      <DocsH3>Audio</DocsH3>
      <DocsP>
        Demo tracks, upload/replace, and project BPM (0 = auto-detect). A demo track loads when a
        project has no audio of its own.
      </DocsP>
      <DocsH3>Export</DocsH3>
      <DocsP>
        Platform presets, format, resolution, trim range, and render. See{' '}
        <DocsLink href="/docs/export">Export</DocsLink>.
      </DocsP>

      <DocsH2 id="canvas-tools">Canvas tools</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Left rail</DocsStrong> — aspect ratio (9:16, 16:9, 1:1) and fullscreen preview.
        </DocsLi>
        <DocsLi>
          <DocsStrong>Right rail</DocsStrong> — layer snap, rule-of-thirds grid, spectrum visibility.
        </DocsLi>
      </DocsUl>
      <DocsP>
        Drag unlocked layers on the canvas to reposition them. Locked layers ignore pointer input.
      </DocsP>

      <DocsH2 id="tour">First-visit tour</DocsH2>
      <DocsP>
        The tour is observational (Next / Back / Skip). Completing or skipping it stores{' '}
        <DocsInlineCode>musicvisualizer:has-seen-editor-tour</DocsInlineCode> in localStorage. It
        auto-starts once after the project loader finishes.
      </DocsP>
      <DocsCallout title="Mobile">
        Phones and small viewports get a desktop-only notice. The studio does not run there.
      </DocsCallout>
    </>
  )
}

export function LayersArticle() {
  return (
    <>
      <DocsH1>Layers</DocsH1>
      <DocsLead>
        Everything on the canvas is a layer. They stack bottom-to-top in the panel list, and each
        type has its own settings plus optional audio and timeline modulation.
      </DocsLead>

      <DocsH2 id="types">Layer types</DocsH2>
      <DocsTable
        headers={['Type', 'What it does']}
        rows={[
          ['Image', 'Still artwork with fit, scale, tint, film grain, and glitch'],
          ['Video', 'Clip that can loop or stay in sync with the loaded track'],
          ['Text', 'Styled 2D type'],
          ['Timer', 'Elapsed / remaining time driven by playback'],
          ['Color', 'Solid fill behind or between other layers'],
          ['Circular bars', 'Radial spectrum bars'],
          ['3D Text', 'Extruded type rendered with Three.js inside the Pixi stage'],
          ['3D', 'A catalog Object3D template (model or code scene)'],
          ['Shader', 'A catalog GLSL preset as a full-frame or layered pass'],
        ]}
      />
      <DocsP>
        An internal <DocsInlineCode>specific</DocsInlineCode> type exists for template configurator
        metadata. It is not added from the Layers panel.
      </DocsP>

      <DocsH2 id="common-controls">Common controls</DocsH2>
      <DocsUl>
        <DocsLi>Name, visibility, lock, opacity</DocsLi>
        <DocsLi>Reset to factory defaults for that type</DocsLi>
        <DocsLi>Duplicate, delete, and insert-below from the layer menu</DocsLi>
      </DocsUl>

      <DocsH2 id="video">Video layers</DocsH2>
      <DocsP>
        Upload a clip. <DocsStrong>Muted</DocsStrong> is on by default so the project soundtrack stays
        the only audio. <DocsStrong>Sync to audio</DocsStrong> seeks the clip to the track time
        (within ~0.25s) and follows play/pause. Otherwise the clip loops independently.
      </DocsP>

      <DocsH2 id="modulation">Parameter modulation</DocsH2>
      <DocsP>
        Most types can bind parameters (opacity, scale, position, rotation, font size, 3D extras) to:
      </DocsP>
      <DocsUl>
        <DocsLi>
          <DocsStrong>Audio</DocsStrong> — one or more spectrum band IDs, with amount, reverse, and
          easing.
        </DocsLi>
        <DocsLi>
          <DocsStrong>Timeline</DocsStrong> — looping or one-shot motion with delay, duration, and
          alternate.
        </DocsLi>
      </DocsUl>
      <DocsP>
        Shader layers can also modulate GLSL uniforms. See{' '}
        <DocsLink href="/docs/audio">Audio & reactivity</DocsLink>.
      </DocsP>
    </>
  )
}
