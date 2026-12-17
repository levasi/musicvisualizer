/**
 * Central English UI copy. Import `copy` where labels/buttons/tooltips need a
 * shared word — keep prose-heavy docs free to write freely, but reuse product
 * terms (Export, Save, …) from here so renames stay one-line.
 *
 * Future locales can swap this module or wrap lookups; keep keys stable.
 */
export const copy = {
  brand: {
    name: 'Music Visualizer',
  },

  common: {
    save: 'Save',
    saving: 'Saving…',
    loading: 'Loading…',
    saved: 'Saved',
    export: 'Export',
    exporting: 'Exporting…',
    cancel: 'Cancel',
    delete: 'Delete',
    reset: 'Reset',
  },

  editor: {
    header: {
      saveTemplate: 'Save template',
      signInToSave: 'Sign in to save',
      takeATour: 'Take a tour',
      noChangesToSave: 'No changes to save',
      allChangesSaved: 'All changes are saved',
      saveShortcutTitle: 'Save (⌘S / Ctrl+S)',
    },
    export: {
      dialogTitle: 'Export',
      dialogDescription: 'Render a video or a still image of the current frame.',
      tabVideo: 'Video',
      tabImage: 'Image',
      imageCta: 'Export image',
      imageNeedsWebgl: 'Image export needs the WebGL renderer.',
      /** OS / browser downloads destination label (folder name). */
      downloadsFolder: 'Downloads',
      cta: 'Export',
      ctaBusy: 'Exporting…',
      needAudioReady: 'Load audio and wait for the visualizer to be ready.',
      cloudHint: 'Cloud render (coming soon) will help with tracks over 5 minutes.',
      showInFolderNeedsPicker:
        'Show in folder needs a saved location. Export again and confirm the save dialog.',
      showInFolderReExportHint:
        'Re-export and confirm the save dialog to enable Show in folder',
      showInFolder: 'Show in folder',
    },
  },

  tour: {
    welcome: {
      title: 'Welcome to the studio',
      body: 'Layers, canvas, audio, and export live here. Take a 30-second tour, or skip anytime.',
      mobileHint:
        'For a better experience, we recommend using the studio on desktop.',
    },
    layers: {
      title: 'Layers',
      body: 'Stack images, video, text, shaders, and 3D. Click + to add one.',
    },
    canvas: {
      title: 'Preview',
      body: 'This is the video. Use the left rail for aspect ratio and fullscreen; the right rail for snap, thirds, and the spectrum.',
    },
    audio: {
      title: 'Audio',
      body: 'A demo track is already loaded. Upload your own song here, or pick another demo.',
    },
    playback: {
      title: 'Playback',
      body: 'Play, scrub, and loop. The spectrum under the player is what layers can react to.',
    },
    export: {
      title: 'Export',
      body: 'Open Export in the header to pick a platform preset and render the video.',
    },
    save: {
      title: 'Save',
      body: 'Open projects from the menu. Sign in to save. You can replay this tour from Help.',
    },
  },
} as const

export type Copy = typeof copy
