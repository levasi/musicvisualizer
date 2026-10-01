import {
  DocsCallout,
  DocsCode,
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
} from '@/components/docs/DocsProse'
import { copy } from '@/content/copy'

export function OverviewArticle() {
  return (
    <>
      <DocsH1>{copy.brand.name} docs</DocsH1>
      <DocsLead>
        A desktop studio for cinematic, audio-reactive videos. Compose layers, bind them to the
        soundtrack, export MP4 or WebM, or embed a live visualizer.
      </DocsLead>

      <DocsH2 id="what-you-can-do">What you can do</DocsH2>
      <DocsUl>
        <DocsLi>
          Open the <DocsLink href="/editor">editor</DocsLink> and stack image, video, text, shader,
          and 3D layers on a Pixi canvas.
        </DocsLi>
        <DocsLi>Upload a track (or use a demo), play it, and drive layer parameters from the frequency spectrum.</DocsLi>
        <DocsLi>Start from a gallery template, save a cloud project, and export a platform-sized video.</DocsLi>
        <DocsLi>
          Drop the visualizer into another site with the <DocsLink href="/docs/embed">embed API</DocsLink>.
        </DocsLi>
      </DocsUl>

      <DocsH2 id="app-map">App map</DocsH2>
      <DocsTable
        headers={['Route', 'What it is']}
        rows={[
          [
            <DocsInlineCode key="home">/</DocsInlineCode>,
            'Marketing home and template gallery',
          ],
          [
            <DocsInlineCode key="editor">/editor</DocsInlineCode>,
            'Desktop studio — layers, audio, canvas, export',
          ],
          [
            <DocsInlineCode key="login">/login</DocsInlineCode>,
            'Google sign-in (required to save projects)',
          ],
          [
            <DocsInlineCode key="embed">/embed/visualizer</DocsInlineCode>,
            'iframe host for live playback',
          ],
          [
            <DocsInlineCode key="docs">/docs</DocsInlineCode>,
            'This documentation',
          ],
        ]}
      />

      <DocsH2 id="how-a-visual-is-built">How a visual is built</DocsH2>
      <DocsP>
        A project is a stack of layers plus an audio file and visualizer settings (aspect ratio,
        colors, frequency bands). The editor preview is the same composition that export renders.
      </DocsP>
      <DocsOlWalkthrough />

      <DocsH2 id="read-next">Read next</DocsH2>
      <DocsUl>
        <DocsLi>
          <DocsLink href="/docs/getting-started">Getting started</DocsLink> — first session in the studio.
        </DocsLi>
        <DocsLi>
          <DocsLink href="/docs/layers">Layers</DocsLink> — every layer type and what it can do.
        </DocsLi>
        <DocsLi>
          <DocsLink href="/docs/architecture">Architecture</DocsLink> — stack, APIs, and persistence.
        </DocsLi>
      </DocsUl>
    </>
  )
}

function DocsOlWalkthrough() {
  return (
    <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
      <li>Add layers from the Layers panel.</li>
      <li>Load audio in the Audio tab (a demo track is already there).</li>
      <li>Play the track and bind layer parameters to spectrum bands.</li>
      <li>Set aspect ratio on the canvas rail, then export from the header.</li>
    </ol>
  )
}

export function GettingStartedArticle() {
  return (
    <>
      <DocsH1>Getting started</DocsH1>
      <DocsLead>Open the studio, make a first visual, and know where save and export live.</DocsLead>

      <DocsH2 id="open-the-studio">Open the studio</DocsH2>
      <DocsP>
        The editor is desktop-only. From the homepage, <DocsStrong>Start Creating</DocsStrong> and{' '}
        <DocsStrong>Get Started</DocsStrong> open a copy of the White Snow template. Template cards
        in the gallery open that template instead.
      </DocsP>
      <DocsUl>
        <DocsLi>
          Start Creating: <DocsInlineCode>/editor?template=white-snow</DocsInlineCode>
        </DocsLi>
        <DocsLi>
          Default editor: <DocsInlineCode>/editor</DocsInlineCode> also opens White Snow. Use{' '}
          <DocsStrong>New</DocsStrong> in the project menu for a blank canvas.
        </DocsLi>
        <DocsLi>
          Saved project: <DocsInlineCode>/editor?project=&lt;id&gt;</DocsInlineCode>
        </DocsLi>
        <DocsLi>
          Published catalog item: <DocsInlineCode>/editor?catalog=&lt;id&gt;</DocsInlineCode>
        </DocsLi>
      </DocsUl>
      <DocsCallout title="First visit">
        After the canvas is ready, a short tour highlights Layers, preview, Audio, playback, Export,
        and Save. Skip it anytime. Replay from the help icon in the header.
      </DocsCallout>

      <DocsH2 id="first-visual">Make a first visual</DocsH2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
        <li>
          In <DocsStrong>Layers</DocsStrong>, click <DocsStrong>+</DocsStrong> and add an image, video,
          text, or color fill.
        </li>
        <li>
          Open the <DocsStrong>Audio</DocsStrong> tab. Keep the demo track or upload MP3, WAV, or OGG.
        </li>
        <li>Press play in the bottom bar and confirm the preview moves with the music.</li>
        <li>Pick 9:16, 16:9, or 1:1 on the left canvas rail.</li>
        <li>
          Open <DocsStrong>{copy.common.export}</DocsStrong> in the header, choose a platform preset, and render.
        </li>
      </ol>

      <DocsH2 id="accounts">Accounts</DocsH2>
      <DocsP>
        You can edit without signing in. Saving a project requires Google sign-in. Guest work stays
        in the current browser session until you save to your account.
      </DocsP>

      <DocsH2 id="local-dev">Run locally</DocsH2>
      <DocsCode>{`npm install
npm run setup:env
npm run dev`}</DocsCode>
      <DocsP>
        Add <DocsInlineCode>GOOGLE_CLIENT_ID</DocsInlineCode> and{' '}
        <DocsInlineCode>GOOGLE_CLIENT_SECRET</DocsInlineCode> to <DocsInlineCode>.env.local</DocsInlineCode>{' '}
        if you need login. See <DocsLink href="/docs/architecture">Architecture</DocsLink> for every
        environment variable.
      </DocsP>
    </>
  )
}
