import { Worker } from 'node:worker_threads'
import workerPath from './worker?modulePath'
import { storageClient, type SessionStorage, type StorageRequest } from '../../ports/session-storage'

const unavailable = { reason: 'storage' }

/** Nur für ausdrücklich gewählte Bestände. Das Öffnen löst keine Migration aus. */
export function createSqliteStorage(path: string, source = workerPath): SessionStorage {
  let worker: Worker | undefined
  let closed = false
  const pending: Array<{ request: StorageRequest; resolve: (reply: unknown) => void }> = []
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
    const thread = new Worker(source, { workerData: { sessionDatabase: path } })
    thread.on('message', (reply: unknown) => {
      pending.shift()?.resolve(reply)
      // Bei vielen Seiten zwischen zwei Antworten auch Fensterereignisse bearbeiten.
      if (pending.length) setImmediate(dispatch)
    })
    thread.on('error', stop)
    thread.on('exit', stop)
    return thread
  }
  return storageClient(
    (request) =>
      new Promise((resolve) => {
        if (closed) return resolve(unavailable)
        pending.push({ request: pending.length ? structuredClone(request) : request, resolve })
        if (pending.length === 1) dispatch()
      })
  )
}
