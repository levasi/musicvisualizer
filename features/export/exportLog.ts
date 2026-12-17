/**
 * Export diagnostics: one record per export (settings, stage timings, render throughput,
 * video decode paths, save outcome, errors). In development it is posted to
 * /api/dev/export-log, which appends it to logs/exports.log; every build also prints a
 * summary to the console.
 */

export type ExportLogKind = 'video' | 'image'
export type ExportLogOutcome = 'saved' | 'cancelled' | 'aborted' | 'failed'

interface ExportLogEvent {
  /** Milliseconds since the export started. */
  t: number
  event: string
  data?: Record<string, unknown>
}

export interface ExportLog {
  readonly id: string
  /** Record something that happened, with optional details. */
  event(name: string, data?: Record<string, unknown>): void
  /** Start timing a stage; call the returned function when it ends. */
  stage(name: string): () => void
  /** Attach summary fields to the record (merged into `context`). */
  set(fields: Record<string, unknown>): void
  /**
   * Add a summary read when the record closes (e.g. counters kept by a video decoder that
   * may still be alive). Its fields land under `summaries[name]`.
   */
  addSummary(name: string, read: () => Record<string, unknown>): void
  /** Close the record and send it. Later calls are ignored. */
  finish(outcome: ExportLogOutcome, error?: unknown): void
}

const ENDPOINT = '/api/dev/export-log'

let activeLog: ExportLog | null = null

/** The export currently running, for code deep in the render path (e.g. video decoding). */
export function getActiveExportLog(): ExportLog | null {
  return activeLog
}

function describeError(error: unknown): Record<string, unknown> | undefined {
  if (error == null) return undefined
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack }
  }
  return { message: String(error) }
}

export function startExportLog(
  id: string,
  kind: ExportLogKind,
  context: Record<string, unknown>,
): ExportLog {
  const startedAt = performance.now()
  const startedIso = new Date().toISOString()
  const events: ExportLogEvent[] = []
  const stages: Record<string, number> = {}
  const fields: Record<string, unknown> = { ...context }
  const summaryReaders = new Map<string, () => Record<string, unknown>>()
  let finished = false

  const elapsed = () => Math.round(performance.now() - startedAt)

  const log: ExportLog = {
    id,
    event(name, data) {
      if (finished) return
      events.push(data ? { t: elapsed(), event: name, data } : { t: elapsed(), event: name })
    },
    stage(name) {
      const stageStart = performance.now()
      log.event(`${name}:start`)
      return () => {
        const ms = Math.round(performance.now() - stageStart)
        stages[name] = (stages[name] ?? 0) + ms
        log.event(`${name}:end`, { ms })
      }
    },
    set(next) {
      Object.assign(fields, next)
    },
    addSummary(name, read) {
      if (finished) return
      let key = name
      for (let n = 2; summaryReaders.has(key); n++) key = `${name} #${n}`
      summaryReaders.set(key, read)
    },
    finish(outcome, error) {
      if (finished) return
      finished = true
      if (activeLog === log) activeLog = null
      const summaries: Record<string, unknown> = {}
      for (const [name, read] of summaryReaders) {
        try {
          summaries[name] = read()
        } catch (e) {
          summaries[name] = { error: describeError(e) }
        }
      }
      const record = {
        id,
        kind,
        outcome,
        startedAt: startedIso,
        totalMs: elapsed(),
        stages,
        context: fields,
        summaries,
        error: describeError(error),
        environment: {
          userAgent: navigator.userAgent,
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
          devicePixelRatio: window.devicePixelRatio,
          visibility: document.visibilityState,
        },
        events,
      }
      console.info(`[export] ${kind} ${outcome} in ${record.totalMs} ms`, record)
      if (process.env.NODE_ENV !== 'development') return
      void fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }).catch(() => {
        /* diagnostics only */
      })
    },
  }

  activeLog = log
  return log
}
