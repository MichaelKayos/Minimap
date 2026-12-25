import { claimProof } from './claim-proof'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxConnection, InboxIdentity, InboxLease, InboxPeer, InboxResult } from '../ports/inbox-host'
import type { InboxJournal, JournalRefusal, OpenDeliveryJournal, OpenInboxJournal } from '../ports/inbox-journal'
import type { GitInbox } from '../ports/git'
import type { InboxThreadWriter } from './thread-writer'
import { publishedUnder, type PublicationRequest } from './publication'
import { sameBranch, resolveInboxRoot, type RootDependencies, type InboxRoot } from './inbox-root'
import { createInboxScanner, hasDeliveryRequests, type InboxScan } from './scan'
import { messageEnvironments, needsEnvironment } from './message-environments'
import { appendReceipt, previousCheckpoint, reconcile, saveCheckpoint, type PendingPublication } from './checkpoint'

type PendingPublicationBase = Omit<PendingPublication, 'origin'>
interface Parts extends RootDependencies {
  files: EnvironmentFiles
  writer: InboxThreadWriter
  trackedInbox?: GitInbox['trackedInbox']
}
type Handler = (channel: InboxRoot & InboxPeer, request: unknown) => Promise<unknown>
const busy = { reason: 'busy' } as const
const unavailable = { reason: 'unavailable' } as const
const conflict = { reason: 'conflict' } as const

function sameCheckout(before: InboxRoot, current: InboxResult<InboxRoot>) {
  return 'value' in current && current.value.id === before.id && current.value.checkout === before.checkout
}

async function tracked(parts: Parts, root: InboxRoot) {
  if (root.checkout === null) return new Set<string>()
  if (!parts.trackedInbox) return
  const run = await parts.trackedInbox(root.root)
  if ('reason' in run) return
  return new Set(run.value.split('\0').filter(Boolean))
}

// Nur noch nicht gesendete Befehle dürfen nach der Besitzübergabe über
// eine neue signierte Verbindung laufen. Keine Wiederholung bei Antwortverlust.
function renewable(
  lease: InboxLease,
  connection: InboxConnection,
  renew: () => Promise<{ lease: InboxLease; connection: InboxConnection } | undefined>
): InboxConnection {
  let ended = false
  let pending: Promise<boolean> | undefined
  async function current() {
    if (!(await lease.stale?.())) return true
    const next = await renew()
    if (!next) return false
    if (ended) {
      next.connection.close()
      return false
    }
    connection.close()
    lease = next.lease
    connection = next.connection
    return true
  }
  return {
    async request(value) {
      if (ended) return unavailable
      pending ??= current()
        .catch(() => false)
        .finally(() => {
          pending = undefined
        })
      if (!(await pending) || ended) return unavailable
      return connection.request(value)
    },
    close() {
      ended = true
      connection.close()
    }
  }
}

export function createInboxCoordinator(parts: Parts) {
  const leases = new Map<string, Promise<InboxResult<InboxLease>>>()
  const tails = new Map<string, Promise<unknown>>()
  let handler: Handler | undefined
  let closed = false
  const deliveries = parts.host.journal('delivery')
  const publications = parts.host.journal('publication')
  const checkpoints = parts.host.journal('checkpoint')
  const environments = messageEnvironments(parts.host.journal('environment'))

  function election(root: InboxRoot) {
    const pending = leases.get(root.id)
    if (pending) return pending
    const next = parts.host.elect(
      root.id,
      async (peer, input) => {
        if (!handler || closed) return unavailable
        const current = await resolveInboxRoot({ ...parts, desktop: false }, root.root)
        if ('reason' in current || current.value.id !== root.id) return unavailable
        return handler({ ...current.value, ...peer }, input)
      },
      {
        desktop: parts.desktop,
        drain: async () => {
          await tails.get(root.id)
          leases.delete(root.id)
        }
      }
    )
    leases.set(root.id, next)
    return next
  }

  async function acquire(context: AbsolutePath) {
    if (closed) return unavailable
    const found = await resolveInboxRoot(parts, context)
    if ('reason' in found) return found
    // Endete der Koordinator inzwischen, gäbe niemand eine jetzt gewonnene Leihe mehr zurück, und jeder nächste
    // Koordinator dieses Prozesses bliebe ohne Schreibrecht.
    if (closed) return unavailable
    const pending = election(found.value)
    const lease = await pending
    if ('reason' in lease) {
      leases.delete(found.value.id)
      return lease
    }
    if (closed) return unavailable
    // Ein Client kann den Besitzer nur bis zum nächsten Zugriff bezeugen.
    // Nach dessen Ende muss die nächste Wahl die aktuelle Generation prüfen.
    if (!lease.value.owner && leases.get(found.value.id) === pending) leases.delete(found.value.id)
    return { value: found.value, lease: lease.value }
  }

  async function resolve(context: AbsolutePath): Promise<InboxResult<InboxRoot>> {
    const found = await acquire(context)
    return 'reason' in found ? found : { value: found.value }
  }
  /** Der Stamm mit seiner Kennung, wenn dieser Prozess dort schreibt; sonst, warum nicht. */
  async function holding(context: AbsolutePath): Promise<InboxResult<InboxRoot>> {
    const found = await acquire(context)
    if ('reason' in found) return found
    return found.lease.owner ? { value: found.value } : busy
  }
  /** Wie `holding`, nur der Ordner. */
  async function owned(context: AbsolutePath): Promise<InboxResult<AbsolutePath>> {
    const found = await holding(context)
    return 'value' in found ? { value: found.value.root } : found
  }
  async function writable(context: AbsolutePath) {
    const found = await owned(context)
    return 'value' in found ? found.value : undefined
  }

  async function connect(context: AbsolutePath, identity?: InboxIdentity): Promise<InboxResult<InboxConnection>> {
    const found = await acquire(context)
    if ('reason' in found) return found
    const connected = await found.lease.connect(identity)
    if ('reason' in connected) return connected
    return {
      value: renewable(found.lease, connected.value, async () => {
        const next = await acquire(context)
        if ('reason' in next || next.value.id !== found.value.id) return
        const channel = await next.lease.connect(identity)
        if ('value' in channel) return { lease: next.lease, connection: channel.value }
      })
    }
  }
  function journal(kind: 'claims'): OpenInboxJournal {
    const open = parts.host.journal(kind)
    return async (context) => {
      const root = await writable(context)
      return root ? open(root) : unavailable
    }
  }

  const openDelivery: OpenDeliveryJournal & Pick<OpenInboxJournal, 'inspect'> = async (context) => {
    if (!parts.desktop) return unavailable
    const found = await holding(context)
    if ('value' in found) return deliveries(found.value.root)
    return found.reason === 'unavailable' || found.reason === 'busy' ? busy : unavailable
  }
  if (deliveries.inspect) openDelivery.inspect = deliveries.inspect

  async function run<T>(context: AbsolutePath, work: (root: InboxRoot) => Promise<T>) {
    const found = await acquire(context)
    if ('reason' in found) return found
    if (!found.lease.owner) return busy
    const root = found.value
    const prior = tails.get(root.id) ?? Promise.resolve()
    const task = prior
      .then(async () => {
        if (closed || !found.lease.owner || !sameCheckout(root, await resolveInboxRoot(parts, context)))
          return unavailable
        return work(root)
      })
      .catch(() => unavailable)
    tails.set(root.id, task)
    const result = await task
    if (tails.get(root.id) === task) tails.delete(root.id)
    return result
  }

  async function withCheckpoint<T>(
    root: InboxRoot,
    work: (journal: InboxJournal) => Promise<T>
  ): Promise<T | JournalRefusal> {
    const journal = await checkpoints(root.root)
    if ('reason' in journal) return journal
    try {
      return await work(journal)
    } finally {
      await journal.close()
    }
  }

  async function refresh(root: InboxRoot, journal: InboxJournal, scan?: InboxScan) {
    const last = previousCheckpoint(journal, root)
    if ('reason' in last) return last
    // Ein inzwischen neuerer Auftrag darf durch eine ältere passive
    // Beobachtung weder verschwinden noch als verbraucht gelten.
    if (scan && !scan.complete) return unavailable
    const recheck = last.value?.pending.length && scan && !hasDeliveryRequests(scan.threads)
    const inventory = !scan || recheck ? await createInboxScanner(parts.files, root.root)() : scan
    if (!inventory.complete) return unavailable
    const indexed = await tracked(parts, root)
    if (!indexed || !sameCheckout(root, await resolveInboxRoot(parts, root.context))) return unavailable
    const current = reconcile(root, inventory, indexed, last.value)
    const saved = await saveCheckpoint(journal, current, last.value)
    return 'reason' in saved ? saved : { value: { pending: current.pending, inventory } }
  }

  async function inspect(context: AbsolutePath, inventory?: InboxScan, checkout?: string | null, expectedId?: string) {
    return run(context, (root) =>
      withCheckpoint(root, async (journal) => {
        if (expectedId !== undefined && expectedId !== root.id) return conflict
        if (checkout !== undefined && checkout !== root.checkout) return conflict
        return refresh(root, journal, inventory)
      })
    )
  }

  async function scan(context: AbsolutePath, inventory?: InboxScan, checkout?: string | null) {
    const result = await inspect(context, inventory, checkout)
    return 'reason' in result ? result : { value: result.value.pending }
  }

  async function acknowledge(context: AbsolutePath, publication: PendingPublication) {
    return run(context, (root) =>
      withCheckpoint(root, async (journal) => {
        const last = previousCheckpoint(journal, root)
        if ('reason' in last) return last
        if (!last.value || !sameBranch(last.value.checkout, root.checkout)) return conflict
        const pending = last.value.pending.filter(
          (row) => row.id !== publication.id || row.fingerprint !== publication.fingerprint
        )
        if (pending.length === last.value.pending.length) return conflict
        return saveCheckpoint(journal, { ...last.value, pending }, last.value)
      })
    )
  }

  async function publicationBaseline(
    root: InboxRoot,
    journal: InboxJournal
  ): Promise<{ initial: boolean; intents?: PendingPublicationBase[] | undefined } | JournalRefusal> {
    const previous = previousCheckpoint(journal, root)
    if ('reason' in previous) return previous
    if (previous.value && sameBranch(previous.value.checkout, root.checkout))
      return { initial: !!previous.value.initial, intents: previous.value.intents }
    const chats = childEntry(ROOT_ENTRY, '.minimap', 'chats')
    const kind = await parts.files.kind(root.root, chats, { follow: false })
    // Bei einem nachweislich leeren Stamm ist die leere Baseline bereits vollständig.
    if (typeof kind !== 'string') return kind.reason === 'missing' ? { initial: false } : unavailable
    if (kind !== 'folder') return unavailable
    const entries = await parts.files.list(root.root, chats)
    return Array.isArray(entries) ? { initial: entries.length > 0 } : unavailable
  }

  async function publish(
    context: AbsolutePath,
    command: PublicationRequest,
    live: () => Promise<boolean>,
    witness?: () => Promise<boolean>
  ) {
    return run(context, (root) =>
      withCheckpoint(root, async (journal) => {
        if (command.inboxId !== root.id) return conflict
        const status = await publicationBaseline(root, journal)
        if ('reason' in status) return status
        const log = await publications(root.root)
        if ('reason' in log) return log
        try {
          let prepared = false
          const active = async () =>
            !closed && sameCheckout(root, await resolveInboxRoot(parts, context)) && (await live())
          const result = await parts.writer.publish(root.root, log, command, active, {
            witness,
            before: async ({ messageId: id, threadId, fingerprint }) => {
              // Zuerst: Steht die Nachricht im Chat, steht auch fest, aus welchem Fenster sie kam.
              if (needsEnvironment(command) && !(await environments.remember(root.root, id, context))) return false
              const event = await appendReceipt(
                journal,
                root,
                status.initial,
                { id, threadId, fingerprint, actor: command.actor },
                3
              )
              prepared = 'ok' in event
              return prepared
            }
          })
          if ('reason' in result) return result
          // Eine Wiederholung darf auch nach Journalverlust oder Branchwechsel
          // keinen bereits verbrauchten Beleg wieder in den Abgleich einstellen.
          const pending = status.intents?.some(
            (item) =>
              item.id === result.messageId &&
              item.threadId === result.threadId &&
              item.actor === command.actor &&
              item.fingerprint === result.fingerprint
          )
          if (!prepared && !pending) return result
          const receipt = {
            id: result.messageId,
            threadId: result.threadId,
            actor: command.actor,
            fingerprint: result.fingerprint
          }
          const saved = await appendReceipt(journal, root, status.initial, receipt)
          return 'reason' in saved ? saved : result
        } finally {
          // Auch nach einem unklaren Append beim nächsten Auftrag das Journal neu lesen.
          await log.close()
        }
      })
    )
  }

  /** Welche Nachrichten dieser Rechner für `actor` unter diesen Schlüsseln veröffentlichte oder zu schreiben begann. */
  function published(root: InboxRoot, actor: string, keys: readonly string[]) {
    return run(root.root, async () => {
      const log = await publications(root.root)
      if ('reason' in log) return log
      try {
        const requests = keys.map((idempotencyKey) => ({ inboxId: root.id, actor, idempotencyKey }))
        return publishedUnder(log, parts.files.hash.sha256OfText, requests)
      } finally {
        await log.close()
      }
    })
  }

  async function dispose() {
    closed = true
    await Promise.all(tails.values())
    for (const entry of leases.values()) {
      const lease = await entry
      if ('value' in lease) await lease.value.dispose()
    }
    leases.clear()
  }

  return {
    inspectJournal: parts.host.inspectJournal,
    claimProof: claimProof(parts.files, parts.writer, publications),
    run,
    resolve,
    // Nur die registrierte Zuordnung. Kein Besitzerwechsel und keine Zustellung für lokale Prüfnotizen.
    reviewRoot: (context: AbsolutePath) => resolveInboxRoot(parts, context),
    holding,
    owned,
    writable,
    journal,
    openDelivery,
    connect,
    scan,
    inspectCurrent: (root: InboxRoot) => inspect(root.root, undefined, root.checkout, root.id),
    publish,
    published,
    /** Aus welcher Umgebung der Mensch dem mitgelieferten Agenten schrieb, je Nachricht. */
    environmentsOf: (root: InboxRoot) => run(root.root, () => environments.read(root.root)),
    acknowledge,
    onCommand(receive: Handler) {
      handler = receive
    },
    dispose
  }
}

export type InboxCoordinator = ReturnType<typeof createInboxCoordinator>
