/**
 * Der Import-Planer in einem `worker_threads`-Worker (Port
 * `ports/import-planner.ts`): Der Worker startet mit der ersten Quelle und endet,
 * wenn keine mehr offen ist. Bricht er ab, antworten alle offenen Anfragen und
 * alle Quellen, die er hielt, mit `failed`; die nächste Quelle startet einen neuen.
 */
import { Worker } from 'node:worker_threads'
import workerPath from './worker?modulePath'
import type { ImportPlanner, PlannerSource } from '../../ports/import-planner'
import { chunked, joinPlan, type PlanPart, type PlannerReply, type PlannerRequest } from './protocol'

/** Was der Planer vom Thread braucht; im Test ein Ersatz im selben Prozess. */
export interface PlannerThread {
  postMessage(request: PlannerRequest): void
  on(event: 'message', listener: (reply: PlannerReply) => void): unknown
  on(event: 'error' | 'exit', listener: () => void): unknown
  terminate(): unknown
}

type Answered = Exclude<PlannerReply, { op: 'plan-part' }> | typeof failed
type Pending = { resolve: (reply: Answered) => void; parts: PlanPart[] }

const failed = { reason: 'failed' } as const

/** Eine Anfrage ohne Nummer; die vergibt `send`. */
type Ask = PlannerRequest extends infer R ? (R extends unknown ? Omit<R, 'id'> : never) : never

export function createImportPlanner(start: () => PlannerThread = () => new Worker(workerPath)): ImportPlanner {
  let thread: { worker: PlannerThread; generation: number } | undefined
  let generation = 0
  let nextId = 0
  let nextSource = 0
  const pending = new Map<number, Pending>()
  const open = new Set<number>()
  /** Quellen, deren Dateien noch unterwegs sind: Solange endet der Worker nicht. */
  let opening = 0

  function stop(): void {
    thread = undefined
    open.clear()
    for (const { resolve } of pending.values()) resolve(failed)
    pending.clear()
  }

  function running(): { worker: PlannerThread; generation: number } {
    if (thread) return thread
    const worker = start()
    const started = { worker, generation: ++generation }
    worker.on('message', (reply) => {
      const waiting = pending.get(reply.id)
      if ('op' in reply && reply.op === 'plan-part') return void waiting?.parts.push(reply)
      pending.delete(reply.id)
      if (!waiting) return
      if ('op' in reply && reply.op === 'plan' && !('reason' in reply.value))
        waiting.resolve({ ...reply, value: joinPlan(reply.value, waiting.parts) })
      else waiting.resolve(reply)
    })
    worker.on('error', () => thread === started && stop())
    worker.on('exit', () => thread === started && stop())
    thread = started
    return started
  }

  function send(request: Exclude<Ask, { op: 'release' | 'add' }>): Promise<Answered> {
    return new Promise<Answered>((resolve) => {
      try {
        const id = ++nextId
        pending.set(id, { resolve, parts: [] })
        running().worker.postMessage({ ...request, id })
      } catch {
        resolve(failed)
      }
    })
  }

  function release(source: number, at: number): void {
    if (!open.delete(source) || thread?.generation !== at) return
    thread.worker.postMessage({ id: ++nextId, op: 'release', source })
    if (!open.size && !pending.size && !opening) {
      const { worker } = thread
      thread = undefined
      void Promise.resolve(worker.terminate()).catch(() => undefined)
    }
  }

  /** Eine Quelle, solange sie offen ist und der Worker lebt, der sie hält. */
  function sourceAt(source: number, at: number): PlannerSource {
    const alive = () => open.has(source) && thread?.generation === at
    return {
      async survey(fields) {
        const reply = alive() ? await send({ op: 'survey', source, fields }) : failed
        return 'op' in reply && reply.op === 'survey' ? reply.value : failed
      },
      async preview(args) {
        const reply = alive() ? await send({ op: 'preview', source, args }) : failed
        return 'op' in reply && reply.op === 'preview' ? reply.value : failed
      },
      async plan(args) {
        const reply = alive() ? await send({ op: 'plan', source, args }) : failed
        return 'op' in reply && reply.op === 'plan' ? reply.value : failed
      },
      release: () => release(source, at)
    }
  }

  return {
    async open(files) {
      const source = ++nextSource
      opening++
      try {
        const at = running().generation
        // In Teilen, mit einer Runde der Ereignisschleife dazwischen: Serialisieren steht nie lange am Stück.
        for (const part of chunked(files, ({ path, text }) => path.length + text.length)) {
          if (thread?.generation !== at) return failed
          thread.worker.postMessage({ id: ++nextId, op: 'add', source, files: part })
          await new Promise((resolve) => setImmediate(resolve))
        }
        const reply = await send({ op: 'open', source })
        // Ein Worker, der zwischendurch neu startete, kennt die ersten Teile nicht.
        if (!('op' in reply) || reply.op !== 'open' || thread?.generation !== at) return failed
        open.add(source)
        return sourceAt(source, at)
      } catch {
        return failed
      } finally {
        opening--
      }
    }
  }
}
