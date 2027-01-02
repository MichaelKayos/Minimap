export { reviewLinks } from './review-links'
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
import { createRetry } from '../../shared/util/retry'
import { createDeferrals } from './deferrals'
import type { InboxProfile } from '../ports/inbox-profile'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import { inboxWatchRule } from './watch-rule'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import { createInboxScanner, hasDeliveryRequests, type InboxScan } from './scan'

const reconciliationMs = 120_000
/** So oft sucht der Leser eine geschriebene Nachricht noch einmal, zusammen gut drei Minuten lang. */
const searches = 10
const undecidedCheckout = Symbol('checkout')

export const emptyInboxSnapshot: InboxSnapshot = {
  revision: 0,
  baseline: 0,
  threads: [],
  profiles: [],
  diagnostics: []
}

type InboxListener = (snapshot: InboxSnapshot) => void
/**
 * Braucht dieses Abo gerade keine Änderung, die der Wächter nicht meldet? Ruhen alle, entfällt der Vollabgleich im Takt,
 * bis jemand liest, und der Branch wird selten gefragt (remote-control/504).
 */
type Rests = () => boolean

interface InboxDependencies {
  data?: InboxProfile
  files: Pick<EnvironmentFiles, 'kind' | 'list' | 'readText' | 'checkReference'>
  watcher: FileWatcher
  /** Der Branch oder der abgelöste Commit des Ordners. Außerhalb eines Repositorys leer. */
  branchOf(root: AbsolutePath): Promise<string | null | undefined>
  reconcile?(root: AbsolutePath, inventory?: InboxScan, checkout?: null): Promise<unknown>
  log: Pick<Logger, 'error'>
}

interface InboxSubscription extends Disposable {
  /**
   * Der Stand der Platte bei dieser Frage. `awaited`: Diese Nachricht liegt schon dort; das Lesemodell liest dafür alles
   * und sieht nach einem gescheiterten Lesen von selbst wieder nach, bis sie im Stand steht (remote-control/504).
   */
  read(awaited?: string): Promise<InboxSnapshot>
}

class Baseline {
  private pending = true
  private history = new Set<string>()
  private readonly written = new Set<string>()
  private readonly archivedHistory = new Set<string>()
  private archivedThreads = new Set<string>()
  private readonly fingerprints = new Map<string, string>()
  private epoch = 0

  reset(): void {
    this.pending = true
  }

  /**
   * Der Nutzer schrieb diese Nachricht gerade: Sie ist nie Bestand, auch wenn der Anfang neu gesetzt wird, etwa
   * nach einer Sperre von Git. Zweimal beginnt sie nicht, denn das Journal kennt ihren Auftrag.
   */
  wrote(id: string): void {
    this.written.add(id)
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
          isNew: canDeliver && !changed && (this.written.has(message.id) || !this.history.has(message.id)),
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
  const listeners = new Map<InboxListener, Rests>()
  const rests: Rests = () => [...listeners.values()].every((calm) => calm())
  /** Der Vollabgleich fiel aus, weil alle ruhten; das nächste Lesen holt ihn nach. */
  let overdue = false
  /** Geschriebene Nachrichten, die noch in keinem gültigen Stand stehen. Der Wächter kann ihr Ereignis verpassen. */
  const awaited = new Set<string>()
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
  /** Fragen nach dem Stand der Platte (`fresh`) und die jüngste, die ein veröffentlichter Scan beantwortet. */
  let asked = 0
  let answered = 0

  const route = () => parts.branchOf(root)
  const failed = (error: unknown) => parts.log.error('Inbox lesen', error)

  function setSnapshot(content: Omit<InboxSnapshot, 'revision'>, inventory?: InboxScan): void {
    const encoded = JSON.stringify(content)
    if (published === encoded) return
    published = encoded
    snapshot = { ...content, revision: snapshot.revision + 1 }
    if (snapshot.checkout !== undefined && inventory) {
      // Nur außerhalb von Git bedeutet die V1-Angabe exakt dasselbe wie
      // der verifizierte Checkout. Ein symbolischer HEAD reicht nie.
      const passive = snapshot.checkout === null && inventory.complete && !hasDeliveryRequests(inventory.threads)
      const task = passive ? parts.reconcile?.(root, inventory, null) : parts.reconcile?.(root)
      void task?.catch(failed)
    }
    for (const listener of listeners.keys()) listener(snapshot)
  }

  function reusableChanges(checkout: string | null | undefined, ready: boolean, changes?: Set<string>) {
    return ready && checkout !== undefined && checkout === scannedCheckout ? changes : undefined
  }

  /**
   * Stand der Checkout beim Scan nicht fest, liest das Lesemodell nach 1, 2, 4, 8 und 16 s erneut. Eine kurze Sperre von
   * Git sieht oft nur der Scan; eine längere sieht auch die Abfrage des Branchs, und ihr Ende löst selbst ein Lesen aus.
   */
  const undecided = createRetry(() => follower.touch(), 5)
  const follower = follow({
    async read() {
      const current = generation
      const question = asked
      const ready = watchReady
      const changes = overdue ? undefined : dirtyChats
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
      if (after === undefined) return { scan, ready: false, full, question }
      if (oldBranch !== after) baseline.reset()
      oldBranch = after
      return { scan, ready: ready && watchReady, checkout: after, full, question }
    },
    same: () => false,
    publish(result) {
      if (result !== undefined) {
        answered = Math.max(answered, result.question)
        if ('checkout' in result) undecided.stop()
        else undecided.later()
        if (result.full) {
          overdue = false
          reconcileLater()
        }
        const resultSnapshot = baseline.apply(result.scan, result.ready)
        if ('checkout' in result && result.ready && result.scan.complete) resultSnapshot.checkout = result.checkout
        setSnapshot(resultSnapshot, result.scan)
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
      if (rests()) {
        overdue = true
        return
      }
      dirtyChats = undefined
      afterWrites.touch()
    }, reconciliationMs)
  }

  const watch = parts.watcher.watch(root, inboxWatchRule, (event) => {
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
      undecided.reset()
      if (live()) afterWrites.touch()
      return true
    },
    rests,
    ms: 500,
    failed
  })

  /**
   * Wer neu liest, etwa eine neu geladene Seite, bekommt den Stand der Platte bei seiner Frage,
   * nicht den zuletzt gemeldeten: Der Leser überdauert das Neuladen (Aufmerksamkeit und Zustellung
   * folgen ihm weiter), und der Wächter meldet eine Änderung erst nach einer Weile. Bis dahin fehlte
   * etwa ein eben angelegter Chat, und die Suche fand ihn nicht. Der Scan liest die Liste der Chats
   * neu, Chats ohne Meldung des Wächters aus dem Speicher. Zählt nur ein Scan, der nach der Frage
   * begann; verwirft eine Änderung ihn, folgt ein neuer, höchstens drei, damit sie nicht hängt.
   */
  async function fresh(): Promise<void> {
    const question = ++asked
    for (let attempt = 0; attempt < 3 && answered < question; attempt++) await follower.now()
  }

  const search = createRetry(() => void find(), searches)
  async function find(): Promise<void> {
    // Auch ein Lesen, das gerade läuft, gilt damit nicht mehr: Es begann vielleicht vor der Nachricht.
    dirtyChats = undefined
    await fresh()
    if (snapshot.checkout !== undefined) {
      for (const { messages } of snapshot.threads) for (const { id } of messages) awaited.delete(id)
    }
    if (awaited.size) search.later()
    else search.stop()
  }

  return {
    listeners,
    /** Wieder braucht jemand den Stand: nachholen, was in der Ruhe ausfiel. */
    wake(): void {
      if (overdue) afterWrites.touch()
      branch.now()
    },
    current: () => snapshot,
    async read(message?: string): Promise<InboxSnapshot> {
      if (message === undefined) await fresh()
      else {
        baseline.wrote(message)
        awaited.add(message)
        search.reset()
        await find()
      }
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
      undecided.stop()
      awaited.clear()
      search.stop()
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
  const reminders = createDeferrals(parts.data)
  const readers = new Map<AbsolutePath, ReturnType<typeof readEnvironment>>()

  function subscribe(root: AbsolutePath, listener: InboxListener, rests: Rests = () => false): InboxSubscription {
    const known = readers.get(root)
    const reader = known ?? readEnvironment(parts, root)
    readers.set(root, reader)
    const forward: InboxListener = (snapshot) => listener(snapshot)
    reader.listeners.set(forward, rests)
    if (known && !rests()) known.wake()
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
    reminders,
    current: (root: AbsolutePath) => readers.get(root)?.current(),
    async resetBaseline(root: AbsolutePath) {
      await readers.get(root)?.resetBaseline()
    },
    dispose() {
      for (const reader of readers.values()) reader.dispose()
      readers.clear()
      reminders.dispose()
    }
  }
}

export type InboxReadModel = ReturnType<typeof createInboxReadModel>
export { exchangeInbox } from './exchange'
export { copyArtifact, previewArtifact } from './artifacts'
export { archiveInactive } from './inactive'
export { diagnoseInbox } from './diagnosis'
export { createInboxSearch } from './search'
export { previewInboxProfile, saveInboxProfile } from './profile-writer'

export { createInboxDelivery, type InboxDelivery } from './delivery-service'
export { inboxBundling, type BundlePolicy } from './delivery-bundles'
export { inspectSessionIds } from './delivery-journal'
export { createInboxThreadWriter, type InboxThreadWriter } from './thread-writer'
export { writeInboxAnswer } from './write-answer'
export { startUnheard } from './unheard-start'
export { answerInboxQuestion } from './question-actions'
export { watchInboxAttention } from './attention'
export { emptyDeliverySnapshot } from './delivery-service'

export { createAutopilotQuestions, type AutopilotQuestions } from './autopilot-questions'
export type { AutopilotQuestionSessions } from './session-hold'
export { createAutopilotDecisions } from './autopilot-decisions'
export { createInboxAccess, type InboxAccess } from './access'

export { createInboxCoordinator, type InboxCoordinator } from './coordinator'

export { createInboxClaims, type InboxClaims } from './claims'
export type { InboxClaimRow } from './claim-ledger'

export { createInboxDispatch } from './dispatch'
export { postFromInbox } from './human-post'

export { createManagedInbox } from './managed'
export { createInboxMcp } from './mcp'
export { inboxMcpTools } from './mcp-tools'

export { projectSetup } from './project-setup'

export { readInboxMemory, createInboxNotices } from './notices'

export { createInboxJobs } from './jobs'

export { createInboxBackground, type AppTrayInbox, type InboxBackground, type InboxTraySlot } from './background'
