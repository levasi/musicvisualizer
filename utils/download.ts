export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  // Large video blobs can take a moment to hand off to the download manager; revoking the
  // URL too early can cancel the download.
  window.setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60_000)
}

export function sanitizeFilename(name: string, ext: string) {
  const base = name.trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-') || 'visualizer-export'
  return `${base}.${ext}`
}
