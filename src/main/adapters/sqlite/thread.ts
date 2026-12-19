import { Worker } from 'node:worker_threads'

const unavailable = { reason: 'storage' }

/**
 * Eine Verbindung in einem Arbeits-Thread mit serieller Warteschlange: eine Anfrage nach der
 * anderen, damit Sperren und große Antworten die Ereignisschleife nicht blockieren. Der Thread
 * startet mit der ersten Anfrage. Nach Fehler oder Ende antwortet jede Anfrage mit `storage`.
 */
export function serialWorker<R>(source: string, workerData: unknown): (request: R) => Promise<unknown> {
  let worker: Worker | undefined
  let closed = false
  const pending: Array<{ request: R; resolve: (reply: unknown) => void }> = []
  function stop() {
    closed = true
    for (const { resolve } of pending.splice(0)) resolve(unavailable)
  }
  function dispatch() {
    const next = pending[0]
    if (!next) return
    try {
      worker ??= start()
      worker.postMessage(next.request)
    } catch {
      stop()
      void worker?.terminate()
    }
  }
  function start() {
    const thread = new Worker(source, { workerData })
    thread.on('message', (reply: unknown) => {
      pending.shift()?.resolve(reply)
      // Bei vielen Seiten zwischen zwei Antworten auch Fensterereignisse bearbeiten.
      if (pending.length) setImmediate(dispatch)
    })
    thread.on('error', stop)
    thread.on('exit', stop)
    return thread
  }
  return (request) =>
    new Promise((resolve) => {
      if (closed) return resolve(unavailable)
      pending.push({ request: pending.length ? structuredClone(request) : request, resolve })
      if (pending.length === 1) dispatch()
    })
}
