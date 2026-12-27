import {
  defaultDeliverySettings,
  type ManageChain,
  type DeliveryCommandResult,
  type DeliveryControl,
  type DeliverySettings,
  type DeliverySnapshot
} from '../../shared/agent-inbox/delivery'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { MigrationCommand, MigrationResult } from '../../shared/agent-inbox/migration'
import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { OpenInboxJournal } from '../ports/inbox-journal'
import type { Logger } from '../ports/logger'
import { DeliveryEngine } from './delivery-engine'
import type { DeliveryRuntime } from './delivery-turn'
import { inspectSessionIds, loadDeliveryJournal, type DeliveryJournal } from './delivery-journal'

export const emptyDeliverySnapshot: DeliverySnapshot = {
  revision: 0,
  deliveries: [],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'unknown',
  journalAvailable: false
}

type Listener = (snapshot: DeliverySnapshot) => void
type WatchInbox = (
  root: AbsolutePath,
  listener: (snapshot: InboxSnapshot) => void
) => Disposable & { read(): Promise<InboxSnapshot> }

interface DeliveryServiceParts extends DeliveryRuntime {
  openJournal: OpenInboxJournal
  watchInbox: WatchInbox
  log: Pick<Logger, 'error'>
}

class EnvironmentDelivery {
  readonly listeners = new Set<Listener>()
  readonly engine: Promise<DeliveryEngine | undefined>
  private current: DeliveryEngine | undefined
  private journal: DeliveryJournal | undefined
  private watch: Disposable | undefined
  private generation = 0
  private timer: NodeJS.Timeout | undefined

  private readonly root: AbsolutePath
  private readonly parts: DeliveryServiceParts

  constructor(root: AbsolutePath, parts: DeliveryServiceParts, remember: (id: SessionId) => void) {
    this.root = root
    this.parts = parts
    this.engine = this.open(remember).catch((error: unknown) => {
      this.parts.log.error('Inbox-Journal öffnen', error)
      return undefined
    })
  }

  private async open(remember: (id: SessionId) => void): Promise<DeliveryEngine | undefined> {
    const journal = await loadDeliveryJournal(this.parts.openJournal, this.root, remember)
    if ('reason' in journal) return undefined
    this.journal = journal
    const engine = new DeliveryEngine(this.root, journal, this.parts, (snapshot) => {
      for (const listener of this.listeners) listener(snapshot)
    })
    await engine.initialize()
    this.current = engine
    return engine
  }

  runningCount(): number {
    return this.current?.runningCount() ?? 0
  }

  async ownsSession(id: SessionId): Promise<boolean> {
    await this.engine
    return this.journal?.sessionIds.has(id) ?? false
  }

  follow(): void {
    if (this.watch) return
    const generation = ++this.generation
    let revision = -1
    const receive = (snapshot: InboxSnapshot) => {
      if (snapshot.revision < revision || generation !== this.generation) return
      revision = snapshot.revision
      void this.engine
        .then((engine) => {
          if (engine && generation === this.generation) return engine.observe(snapshot)
        })
        .catch((error: unknown) => this.parts.log.error('Inbox-Zustellung abgleichen', error))
    }
    const watch = this.parts.watchInbox(this.root, receive)
    this.watch = watch
    void this.engine.then((engine) => {
      if (this.watch === watch) engine?.resume()
    })
    void watch
      .read()
      .then(receive)
      .catch((error: unknown) => this.parts.log.error('Inbox für Zustellungen lesen', error))
    // Bei belegter Session oder fehlender Anmeldung erneut nachsehen. Eine leere Warteschlange bleibt still.
    this.timer = setInterval(() => {
      void this.engine
        .then((engine) => engine?.refresh())
        .catch((error: unknown) => this.parts.log.error('Inbox aktualisieren', error))
    }, 30_000)
    this.timer.unref()
  }

  unfollow(): Promise<void> {
    this.generation++
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
    this.watch?.dispose()
    this.watch = undefined
    return this.engine.then((engine) => engine?.suspend()).then(() => undefined)
  }

  async close(): Promise<void> {
    await this.unfollow()
    await (await this.engine)?.close()
  }
}

export function createInboxDelivery(parts: DeliveryServiceParts) {
  const environments = new Map<AbsolutePath, EnvironmentDelivery>()
  let ending = false
  let shutdown: Promise<void> | undefined
  const sessionIds = new Set<SessionId>()
  let inspection: Promise<void> | undefined
  const remember = (id: SessionId): void => {
    sessionIds.add(id)
  }

  function subscribe(root: AbsolutePath, onChange: Listener): Disposable {
    if (ending) return { dispose() {} }
    const entry = environments.get(root) ?? new EnvironmentDelivery(root, parts, remember)
    environments.set(root, entry)
    entry.listeners.add(onChange)
    entry.follow()
    return {
      dispose() {
        entry.listeners.delete(onChange)
        if (!entry.listeners.size) void entry.unfollow()
      }
    }
  }

  async function emergency(): Promise<DeliveryCommandResult> {
    const results = await Promise.all(
      [...environments.values()].map(
        async ({ engine }) => (await engine)?.manage({ action: 'emergency' }) ?? unavailable
      )
    )
    return results.some((result) => 'reason' in result) ? unavailable : { ok: true }
  }
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }
  return {
    name: 'inbox.shutdown',
    /** Die Zuordnung für Sessions und für die spätere Kostenansicht. */
    async knownSessionIds(): Promise<ReadonlySet<SessionId>> {
      const read = parts.openJournal.inspect
      if (read) {
        inspection ??= inspectSessionIds(read(), remember).catch((error: unknown) =>
          parts.log.error('Inbox-Sessions aus Journalen lesen', error)
        )
        await inspection
      }
      return sessionIds
    },
    async ownsSession(root: AbsolutePath, id: SessionId): Promise<boolean> {
      return (await environments.get(root)?.ownsSession(id)) ?? false
    },
    runningCount(): number {
      let count = 0
      for (const environment of environments.values()) count += environment.runningCount()
      return count
    },
    subscribe,
    async read(root: AbsolutePath): Promise<DeliverySnapshot> {
      return (await environments.get(root)?.engine)?.snapshot() ?? emptyDeliverySnapshot
    },
    async migrate(root: AbsolutePath, files: EnvironmentFiles, command: MigrationCommand): Promise<MigrationResult> {
      const engine = await environments.get(root)?.engine
      if (!engine || ending) return { reason: 'unavailable' }
      return engine.migrate(files, command)
    },
    async control(root: AbsolutePath, command: DeliveryControl): Promise<DeliveryCommandResult> {
      return (await environments.get(root)?.engine)?.control(command) ?? unavailable
    },
    emergency,
    async manage(root: AbsolutePath, command: ManageChain): Promise<DeliveryCommandResult> {
      if (command.action === 'emergency') return emergency()
      return (await environments.get(root)?.engine)?.manage(command) ?? unavailable
    },
    async configure(root: AbsolutePath, settings: DeliverySettings): Promise<DeliveryCommandResult> {
      return (await environments.get(root)?.engine)?.configure(settings) ?? unavailable
    },
    async pauseThread(root: AbsolutePath, threadId: string, paused: boolean): Promise<DeliveryCommandResult> {
      const engine = await environments.get(root)?.engine
      return engine ? engine.pauseThread(threadId, paused) : unavailable
    },
    shutdown(): Promise<void> | void {
      ending = true
      if (!environments.size) return
      shutdown ??= Promise.all([...environments.values()].map((env) => env.close())).then(() => undefined)
      return shutdown
    },
    dispose() {
      void this.shutdown()?.catch((error: unknown) => parts.log.error('Inbox beenden', error))
    }
  }
}

export type InboxDelivery = ReturnType<typeof createInboxDelivery>
