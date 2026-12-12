import { isAbsolute, relative, sep } from 'node:path'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import {
  inboxIdSchema,
  type InboxDiagnostic,
  type InboxMessage,
  type InboxSnapshot
} from '../../shared/agent-inbox/model'
import { collect } from '../../shared/util/collect'
import { follow, poll } from '../../shared/util/follow'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher, WatchRule } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import { createInboxScanner, type InboxScan } from './scan'

const reconciliationMs = 120_000
const undecidedCheckout = Symbol('checkout')

const rule: WatchRule = {
  depth: 3,
  keep: [
    { depth: 0, name: '.minimap' },
    { depth: 1, name: 'chats' },
    { depth: 1, name: 'agents' },
    { depth: 3, suffix: '.md' }
  ]
}

export const emptyInboxSnapshot: InboxSnapshot = {
  revision: 0,
  baseline: 0,
  threads: [],
  profiles: [],
  diagnostics: []
}

type InboxListener = (snapshot: InboxSnapshot) => void

interface InboxDependencies {
  files: Pick<EnvironmentFiles, 'kind' | 'list' | 'readText' | 'checkReference'>
  watcher: FileWatcher
  /** Der Branch oder der abgelöste Commit des Ordners. Außerhalb eines Repositorys leer. */
  branchOf(root: AbsolutePath): Promise<string | null | undefined>
  log: Pick<Logger, 'error'>
}

interface InboxSubscription extends Disposable {
  read(): Promise<InboxSnapshot>
}

class Baseline {
  private pending = true
  private history = new Set<string>()
  private readonly archivedHistory = new Set<string>()
  private archivedThreads = new Set<string>()
  private readonly fingerprints = new Map<string, string>()
  private epoch = 0

  reset(): void {
    this.pending = true
  }

  apply(scan: InboxScan, watchReady: boolean): Omit<InboxSnapshot, 'revision'> {
    if (this.pending && watchReady && scan.complete) {
      this.pending = false
      this.epoch++
      this.history = scan.seenMessageIds
      this.fingerprints.clear()
      this.archivedHistory.clear()
      this.archivedThreads.clear()
    }
    const canDeliver = !this.pending && scan.complete && watchReady
    if (canDeliver) this.rememberArchive(scan.threads)
    const diagnostics = [...scan.diagnostics]
    const threads = scan.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.map((message): InboxMessage => {
        const previous = this.fingerprints.get(message.id)
        const changed = previous !== undefined && previous !== message.fingerprint
        if (changed) {
          diagnostics.push({
            entry: `.minimap/chats/${thread.id}/${message.id}.md`,
            kind: 'message',
            reason: 'message-changed'
          })
        } else if (canDeliver) {
          this.fingerprints.set(message.id, message.fingerprint)
        }
        const archived = thread.lifecycle === 'archived' || this.archivedHistory.has(message.id)
        return {
          ...message,
          isNew: canDeliver && !changed && !this.history.has(message.id),
          ...(archived ? { archivedHistory: true } : {})
        }
      })
    }))
    sortDiagnostics(diagnostics)
    return { baseline: this.epoch, threads, profiles: scan.profiles, diagnostics }
  }

  private rememberArchive(threads: InboxScan['threads']): void {
    const archived = new Set<string>()
    for (const thread of threads) {
      if (thread.lifecycle === 'archived') archived.add(thread.id)
      // Auch Dateien, die erst beim ersten Scan der wieder geöffneten Unterhaltung sichtbar sind, bleiben Historie.
      if (archived.has(thread.id) || this.archivedThreads.has(thread.id)) {
        for (const { id } of thread.messages) this.archivedHistory.add(id)
      }
    }
    this.archivedThreads = archived
  }
}

function sortDiagnostics(diagnostics: InboxDiagnostic[]): void {
  diagnostics.sort((a, b) => a.entry.localeCompare(b.entry) || a.reason.localeCompare(b.reason))
}

/** Nur Pfade, die eindeutig zu einem Chat gehören, erlauben die Wiederverwendung anderer Chats. */
function touchedChat(root: AbsolutePath, path: string): string | undefined {
  if (!isAbsolute(path)) return undefined
  const [metadata, chats, id] = relative(root, path).split(sep)
  return metadata === '.minimap' && chats === 'chats' && v.is(inboxIdSchema, id) ? id : undefined
}

function readEnvironment(parts: InboxDependencies, root: AbsolutePath) {
  const listeners = new Set<InboxListener>()
  const baseline = new Baseline()
  const scanInbox = createInboxScanner(parts.files, root)
  let snapshot = emptyInboxSnapshot
  let published = ''
  let oldBranch: string | null | undefined
  let watchReady = false
  let generation = 0
  let dirtyChats: Set<string> | undefined
  let scannedCheckout: string | null | undefined
  let reconciliation: ReturnType<typeof setTimeout> | undefined

  const route = () => parts.branchOf(root)
  const failed = (error: unknown) => parts.log.error('Inbox lesen', error)

  function setSnapshot(content: Omit<InboxSnapshot, 'revision'>): void {
    const encoded = JSON.stringify(content)
    if (published === encoded) return
    published = encoded
    snapshot = { ...content, revision: snapshot.revision + 1 }
    for (const listener of listeners) listener(snapshot)
  }

  function reusableChanges(checkout: string | null | undefined, ready: boolean, changes?: Set<string>) {
    return ready && checkout !== undefined && checkout === scannedCheckout ? changes : undefined
  }

  const follower = follow({
    async read() {
      const current = generation
      const ready = watchReady
      const changes = dirtyChats
      dirtyChats = new Set()
      const before = await route()
      const reusable = reusableChanges(before, ready, changes)
      const scan = await scanInbox(reusable)
      const full = reusable === undefined
      const after = await route()
      if (before !== after || current !== generation) {
        baseline.reset()
        scannedCheckout = undefined
        dirtyChats = undefined
        follower.touch()
        return undefined
      }
      scannedCheckout = after
      if (dirtyChats === undefined || dirtyChats.size > 0) {
        follower.touch()
        return undefined
      }
      if (after === undefined) return { scan, ready: false, full }
      if (oldBranch !== after) baseline.reset()
      oldBranch = after
      return { scan, ready: ready && watchReady, checkout: after, full }
    },
    same: () => false,
    publish(result) {
      if (result !== undefined) {
        if (result.full) reconcileLater()
        const resultSnapshot = baseline.apply(result.scan, result.ready)
        if ('checkout' in result && result.ready && result.scan.complete) resultSnapshot.checkout = result.checkout
        setSnapshot(resultSnapshot)
      }
    },
    collectMs: 180,
    failed
  })

  // Direkte Schreiber sollen atomar veröffentlichen. Die Ruhezeit fängt kurze Schreibfolgen im Editor ab.
  const afterWrites = collect(180, () => void follower.refresh(), { restart: true })
  function reconcileLater(): void {
    clearTimeout(reconciliation)
    reconciliation = setTimeout(() => {
      dirtyChats = undefined
      afterWrites.touch()
    }, reconciliationMs)
  }

  const watch = parts.watcher.watch(root, rule, (event) => {
    const chat = event.kind === 'touched' ? touchedChat(root, event.path) : undefined
    if (chat === undefined) dirtyChats = undefined
    else dirtyChats?.add(chat)
    if (event.kind === 'error') {
      watchReady = false
      afterWrites.touch()
      return
    }
    if (event.kind !== 'touched') watchReady = true
    afterWrites.touch()
  })
  const branch = poll({
    async look() {
      const current = await route()
      return current === undefined ? undecidedCheckout : current
    },
    async apply(_branch, live) {
      if (live()) afterWrites.touch()
      return true
    },
    ms: 500,
    failed
  })

  return {
    listeners,
    async read(): Promise<InboxSnapshot> {
      if (!snapshot.revision) await follower.now()
      return snapshot
    },
    async resetBaseline(): Promise<void> {
      generation++
      dirtyChats = undefined
      baseline.reset()
      const { revision: _revision, ...content } = snapshot
      setSnapshot({
        ...content,
        checkout: undefined,
        threads: content.threads.map((thread) => ({
          ...thread,
          messages: thread.messages.map((message) => ({ ...message, isNew: false }))
        }))
      })
      await follower.now()
    },
    dispose() {
      clearTimeout(reconciliation)
      afterWrites.cancel()
      watch.close()
      branch.close()
      follower.close()
      listeners.clear()
    }
  }
}

/** Ein Leser je aufgelöstem Umgebungsordner. Die letzte Anmeldung gibt den Wächter frei. */
export function createInboxReadModel(parts: InboxDependencies) {
  const readers = new Map<AbsolutePath, ReturnType<typeof readEnvironment>>()

  function subscribe(root: AbsolutePath, listener: InboxListener): InboxSubscription {
    const reader = readers.get(root) ?? readEnvironment(parts, root)
    readers.set(root, reader)
    const forward: InboxListener = (snapshot) => listener(snapshot)
    reader.listeners.add(forward)
    return {
      read: reader.read,
      dispose() {
        reader.listeners.delete(forward)
        if (!reader.listeners.size && readers.get(root) === reader) {
          readers.delete(root)
          reader.dispose()
        }
      }
    }
  }

  return {
    subscribe,
    async resetBaseline(root: AbsolutePath) {
      await readers.get(root)?.resetBaseline()
    },
    dispose() {
      for (const reader of readers.values()) reader.dispose()
      readers.clear()
    }
  }
}

export type InboxReadModel = ReturnType<typeof createInboxReadModel>
export { readEditableInboxProfile, saveInboxProfile } from './profile-writer'

export { createInboxDelivery, type InboxDelivery } from './delivery-service'
export { createInboxThreadWriter, type InboxThreadWriter } from './thread-writer'
export { writeInboxAnswer } from './write-answer'
export { answerInboxQuestion } from './question-actions'
export { watchInboxAttention } from './attention'
export { emptyDeliverySnapshot } from './delivery-service'

export {
  createAutopilotQuestions,
  type AutopilotQuestions,
  type AutopilotQuestionSessions
} from './autopilot-questions'
