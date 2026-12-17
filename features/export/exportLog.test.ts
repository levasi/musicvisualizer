// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getActiveExportLog, startExportLog } from '~/features/export/exportLog'

describe('startExportLog', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('collects stages, events and summaries, then posts one record in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const fetchMock = vi.fn(() => Promise.resolve(new Response('{}')))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'info').mockImplementation(() => {})

    const log = startExportLog('export-1', 'video', { fps: 30 })
    expect(getActiveExportLog()).toBe(log)

    const endBake = log.stage('bake')
    endBake()
    log.event('render:progress', { renderedFrames: 10 })
    log.set({ totalFrames: 100 })
    let decoded = 1
    log.addSummary('video a', () => ({ framesDecoded: decoded }))
    log.addSummary('video a', () => ({ framesDecoded: 0 }))
    decoded = 42
    log.finish('saved')
    log.finish('failed')

    expect(getActiveExportLog()).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/dev/export-log')
    const record = JSON.parse(init.body as string)
    expect(record.outcome).toBe('saved')
    expect(record.context).toEqual({ fps: 30, totalFrames: 100 })
    expect(Object.keys(record.stages)).toEqual(['bake'])
    expect(record.summaries).toEqual({
      'video a': { framesDecoded: 42 },
      'video a #2': { framesDecoded: 0 },
    })
    expect(record.events.map((e: { event: string }) => e.event)).toEqual([
      'bake:start',
      'bake:end',
      'render:progress',
    ])
  })

  it('records the error and does not post outside development', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    startExportLog('export-2', 'image', {}).finish('failed', new Error('boom'))

    expect(fetchMock).not.toHaveBeenCalled()
    const record = info.mock.calls[0]?.[1] as { error: { message: string } }
    expect(record.error.message).toBe('boom')
  })
})
