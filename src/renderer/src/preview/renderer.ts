/**
 * Macht Text zu HTML, in einem eigenen Thread: Bei einer großen Datei stünden
 * sonst die Oberfläche und die Terminals.
 */
import type { RenderJob, RenderResult } from './render-job'
import { reportError } from '../report-error'

/** Danach gibt die App auf und zeigt den reinen Text. */
const TIMEOUT_MS = 20_000

export interface PreviewRenderer {
  /** Von den wartenden Aufträgen zählt nur der letzte. */
  render(job: RenderJob): void
  close(): void
}

export function createRenderer(
  done: (job: RenderJob, result: RenderResult) => void
): PreviewRenderer {
  let worker: Worker | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: RenderJob | undefined
  let waiting: RenderJob | undefined

  function stop(): void {
    clearTimeout(timer)
    worker?.terminate()
    worker = undefined
    running = undefined
  }

  // Was läuft, darf fertig werden: Sonst käme bei einer Datei, in die ständig
  // geschrieben wird, nie etwas an.
  function finish(result: RenderResult): void {
    clearTimeout(timer)
    const job = running!
    running = undefined
    done(job, result)
    next()
  }

  function fail(): void {
    const job = running
    stop()
    if (job) done(job, {})
    next()
  }

  function next(): void {
    if (running || !waiting) return
    running = waiting
    waiting = undefined
    if (!worker) {
      worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<RenderResult>) => finish(data)
      worker.onerror = (event) => {
        reportError('Arbeits-Thread der Vorschau', event.message)
        fail()
      }
    }
    timer = setTimeout(fail, TIMEOUT_MS)
    worker.postMessage(running)
  }

  return {
    render(job) {
      waiting = job
      next()
    },
    close() {
      waiting = undefined
      stop()
    }
  }
}
