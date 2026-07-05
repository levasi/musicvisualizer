export interface DefaultTrack {
  id: string
  name: string
  artist: string
  url: string
  genre?: string
}

/** Curated demo tracks — expand to ~5 over time. */
export const DEFAULT_TRACKS: DefaultTrack[] = [
  {
    id: 'future-bass-drop',
    name: 'Future Bass Drop',
    artist: 'Alex Morgan',
    url: '/audio/alex-morgan-future-bass-drop.mp3',
    genre: 'Future Bass',
  },
]

export const PRIMARY_DEFAULT_TRACK = DEFAULT_TRACKS[0]!

/** @deprecated Use PRIMARY_DEFAULT_TRACK.url */
export const DEFAULT_TRACK_URL = PRIMARY_DEFAULT_TRACK.url

/** @deprecated Use PRIMARY_DEFAULT_TRACK.name */
export const DEFAULT_TRACK_NAME = PRIMARY_DEFAULT_TRACK.name

export function getDefaultTrack(id: string): DefaultTrack | undefined {
  return DEFAULT_TRACKS.find((track) => track.id === id)
}

export function getDefaultTrackByUrl(url: string): DefaultTrack | undefined {
  const normalized = url.split('?')[0] ?? url
  return DEFAULT_TRACKS.find(
    (track) =>
      normalized === track.url ||
      normalized.endsWith(track.url) ||
      url.includes(track.url),
  )
}

export function isDefaultTrackUrl(url: string): boolean {
  return getDefaultTrackByUrl(url) !== undefined
}
