/**
 * Die Sessions eines weiteren Kontos über das Agent SDK (mehrere-konten/03, R1): ein Worker je Konto mit eigener
 * Umgebung, denn das SDK liest `CLAUDE_CONFIG_DIR` aus ihr und nimmt den Ordner nicht als Option. Die Umgebung des
 * Hauptprozesses ändert sich nie. Der Worker startet mit der ersten Anfrage. Stürzt er ab, liest ein
 * neuer einmal nach; antwortet er nicht, scheitern nur seine offenen Anfragen. Schweigt schon der Ordner
 * (`folder-answer.ts`), beginnt keine. `dispose` beendet ihn für immer.
 */
import { access, constants, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import workerPath from './session-worker?modulePath'
import { CONFIG_FOLDER_VARIABLE } from '../../../shared/cli-calls/config-folder'
import { folderProbe } from '../../../shared/accounts/folder-answer'
import type { Disposable } from '../../ports/disposable'
import type { ListedSession, SessionStore } from './session-store'
import type { StoreReply, StoreRequest } from './session-worker'

/** Was der Speicher vom Thread braucht; im Test ein Ersatz im selben Prozess. */
interface StoreThread {
  postMessage(request: StoreRequest): void
  on(event: 'message', listener: (reply: StoreReply) => void): unknown
  on(event: 'error' | 'exit', listener: () => void): unknown
  terminate(): unknown
}

type Pending = { resolve(value: unknown): void; reject(error: Error): void; timer: NodeJS.Timeout }

/** So lange darf eine Antwort dauern; danach gilt der Worker als hängend und endet. */
const ANSWER_LIMIT_MS = 30_000

/**
 * Warum der Speicher ohne Antwort des SDK scheitert; steht nur im Protokoll. Nach `worker-ended` (abgestürzt) versucht
 * Lesen es einmal mit einem neuen Worker, damit die Sessions nicht kurz verschwinden.
 */
type StoreFailure = 'folder-silent' | 'projects-unreadable' | 'worker-disposed' | 'worker-ended' | 'worker-timeout'
const failed = (reason: StoreFailure) => new Error(reason)
const ENDED: StoreFailure = 'worker-ended'

function startWorker(folder: string): StoreThread {
  const worker = new Worker(workerPath, { env: { ...process.env, [CONFIG_FOLDER_VARIABLE]: folder } })
  // Ein ruhender Worker hält das Ende der App nicht auf.
  worker.unref()
  return worker
}

/** Wirft, wenn der Ordner fehlt oder sein Verlauf nicht lesbar ist: Das SDK meldete beides als leere Liste. */
async function readable(folder: string): Promise<void> {
  await access(folder)
  const projects = join(folder, 'projects')
  // Ein neues Konto hat noch keinen Verlauf.
  const found = await stat(projects).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  if (found && !found.isDirectory()) throw failed('projects-unreadable')
  if (found) await access(projects, constants.R_OK)
}

interface AccountSessionStore extends SessionStore, Disposable {
  /** Ob der Ordner rechtzeitig antwortet, auch mit einem Fehler. */
  answers(): Promise<boolean>
  /** Erfüllt, sobald er antwortet, gleich wie spät. */
  answered(): Promise<unknown>
}

export function accountSessionStore(
  folder: string,
  start: (folder: string) => StoreThread = startWorker,
  look: (folder: string) => Promise<void> = readable
): AccountSessionStore {
  const probe = folderProbe(() => look(folder))
  let thread: StoreThread | undefined
  let disposed = false
  let nextId = 0
  const pending = new Map<number, Pending>()

  /** Beendet den Thread; was offen ist, scheitert. */
  function stop(ended: StoreThread | undefined, reason: StoreFailure): void {
    if (!ended || thread !== ended) return
    thread = undefined
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer)
      reject(failed(reason))
    }
    pending.clear()
    void Promise.resolve(ended.terminate()).catch(() => undefined)
  }

  function running(): StoreThread {
    if (thread) return thread
    const started = (thread = start(folder))
    started.on('message', (reply) => {
      const waiting = pending.get(reply.id)
      if (!waiting) return
      pending.delete(reply.id)
      clearTimeout(waiting.timer)
      if ('error' in reply) waiting.reject(new Error(reply.error))
      else waiting.resolve(reply.value)
    })
    started.on('error', () => stop(started, ENDED))
    started.on('exit', () => stop(started, ENDED))
    return started
  }

  function ask<Op extends StoreRequest['op']>(op: Op, ...args: Parameters<SessionStore[Op]>): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (disposed) return reject(failed('worker-disposed'))
      if (probe.isSilent()) return reject(failed('folder-silent'))
      const id = ++nextId
      const worker = running()
      const timer = setTimeout(() => stop(worker, 'worker-timeout'), ANSWER_LIMIT_MS)
      timer.unref()
      pending.set(id, { resolve, reject, timer })
      worker.postMessage({ id, op, args } as StoreRequest)
    })
  }

  function read<Op extends 'listSessions' | 'getSessionInfo'>(op: Op, ...args: Parameters<SessionStore[Op]>) {
    return ask(op, ...args).catch((error: unknown) => {
      if (disposed || !(error instanceof Error) || error.message !== ENDED) throw error
      return ask(op, ...args)
    })
  }

  return {
    answers: async () => (await probe.ask()) !== undefined,
    answered: probe.answered,
    async listSessions() {
      const found = await probe.ask()
      if (!found) throw failed('folder-silent')
      if ('error' in found) throw found.error
      return (await read('listSessions')) as ListedSession[]
    },
    getSessionInfo: async (sessionId) => (await read('getSessionInfo', sessionId)) as ListedSession | undefined,
    renameSession: async (...args) => void (await ask('renameSession', ...args)),
    archiveSession: async (...args) => void (await ask('archiveSession', ...args)),
    dispose() {
      disposed = true
      stop(thread, 'worker-disposed')
    }
  }
}
