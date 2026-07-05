const ACCEPTED = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3', 'audio/x-wav']

export const AUDIO_ACCEPTED_EXT = '.mp3,.wav,.ogg'

export function validateAudioFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase()
  const validExt = ['mp3', 'wav', 'ogg'].includes(ext ?? '')
  const validType = ACCEPTED.some(
    (t) => file.type.includes(t.split('/')[1] ?? '') || file.type === t,
  )
  if (!validExt && !validType) {
    return 'Please upload MP3, WAV, or OGG files only.'
  }
  return null
}
