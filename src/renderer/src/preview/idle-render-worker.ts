/** Höchstens ein fertiger Worker je Fenster, ohne Aufträge, Rückrufe oder Ergebnisspeicher.
 * Modulladen und Syntaxfarben bleiben bei einem schnellen Dateiwechsel warm. */
let idle: Worker | undefined
let timeout: ReturnType<typeof setTimeout> | undefined

export function takeRenderWorker(): Worker | undefined {
  clearTimeout(timeout)
  const worker = idle
  idle = undefined
  return worker
}

export function parkRenderWorker(worker: Worker) {
  takeRenderWorker()?.terminate()
  worker.onmessage = null
  worker.onerror = null
  idle = worker
  timeout = setTimeout(() => takeRenderWorker()?.terminate(), 15000)
}
