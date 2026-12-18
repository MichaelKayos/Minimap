/**
 * Macht Text zu HTML, in einem eigenen Thread: Bei einer großen Datei stünden
 * sonst die Oberfläche und die Terminals.
 */
import type { RenderJob, RenderResult, RenderRequest, RenderReply } from './render-job'
import { parkRenderWorker, takeRenderWorker } from './idle-render-worker'
import { reportError } from '../errors/report-error'

/** Danach gibt die App auf und zeigt den reinen Text. */
const TIMEOUT_MS = 20_000

interface PreviewRenderer {
  /** Von den wartenden Aufträgen zählt nur der letzte. */
  render(job: RenderJob): void
  close(): void
}

/**
 * Je Ansicht bleibt nur der letzte Stand je Modus (Markdown samt Diagrammen,
 * Quelltext). Grenze je Eintrag in UTF-16-Einheiten, einschließlich Metadaten.
 * Nachrichten und Canvas verwalten ihre Textsammlungen selbst.
 */
const ENTRY_LIMIT = 1024 * 1024

function cacheKey(job: RenderJob): string | undefined {
  if (job.kind === 'markdowns' || job.text.length > ENTRY_LIMIT) return undefined
  return JSON.stringify(job)
}

function fits(key: string, result: RenderResult): boolean {
  const { html, ...metadata } = result
  if (html === undefined) return false
  const remaining = ENTRY_LIMIT - key.length - html.length
  return remaining > 0 && JSON.stringify(metadata).length <= remaining
}

let serial = 0
export function createRenderer(done: (job: RenderJob, result: RenderResult) => void, reuse = false): PreviewRenderer {
  const cache = new Map<RenderJob['kind'], { key: string; result: RenderResult }>()
  let worker: Worker | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: RenderRequest | undefined
  let waiting: RenderJob | undefined

  function stop(): void {
    clearTimeout(timer)
    worker?.terminate()
    worker = undefined
    running = undefined
  }

  function finish({ id, result }: RenderReply): void {
    if (running?.id !== id) return
    clearTimeout(timer)
    const { job } = running
    running = undefined
    if (!waiting) {
      const key = cacheKey(job)
      if (key && fits(key, result)) cache.set(job.kind, { key, result })
      done(job, result)
    }
    next()
  }

  function fail(): void {
    const job = running?.job
    stop()
    if (job && !waiting) done(job, {})
    next()
  }

  function next(): void {
    if (running || !waiting) return
    running = { id: ++serial, job: waiting }
    waiting = undefined
    if (!worker) {
      const current =
        (reuse ? takeRenderWorker() : undefined) ??
        new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
      worker = current
      current.onmessage = ({ data }: MessageEvent<RenderReply>) => finish(data)
      current.onerror = (event) => {
        if (worker !== current) return
        reportError('Arbeits-Thread der Vorschau', event.message)
        fail()
      }
    }
    timer = setTimeout(fail, TIMEOUT_MS)
    worker.postMessage(running)
  }

  return {
    render(job) {
      const cached = cache.get(job.kind)
      if (cached && cached.key === cacheKey(job)) {
        waiting = undefined
        if (running) stop()
        done(job, cached.result)
        return
      }
      waiting = job
      next()
    },
    close() {
      waiting = undefined
      cache.clear()
      if (reuse && worker && !running) {
        parkRenderWorker(worker)
        worker = undefined
      }
      stop()
    }
  }
}
