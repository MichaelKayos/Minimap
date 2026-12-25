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
import type { OpenDeliveryJournal, OpenInboxJournal } from '../ports/inbox-journal'
import type { Logger } from '../ports/logger'
import { createRetry } from '../../shared/util/retry'
import { createDeliveryFollows } from './delivery-follow'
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
/** Wer nur zusieht (`observe`): Er hält keinen Ordner offen, und seinetwegen startet kein Turn. */
interface DeliveryObserver {
  /** Der neue Stand eines Ordners, auch ohne Fenster. */
  changed(root: AbsolutePath, snapshot: DeliverySnapshot): void
  /**
   * Notstopp in diesem Ordner, sofort und vor jedem Speichern: Laufendes endet, und bis die Pause steht oder ihr
   * Speichern scheiterte, sagt `stopping` ja. Danach kommt `changed`.
   */
  emergency(root: AbsolutePath): void
}
type WatchInbox = (
  root: AbsolutePath,
  listener: (snapshot: InboxSnapshot) => void
) => Disposable & { read(): Promise<InboxSnapshot> }

interface DeliveryServiceParts extends DeliveryRuntime {
  openJournal: OpenDeliveryJournal & Pick<OpenInboxJournal, 'inspect'>
  watchInbox: WatchInbox
  log: Pick<Logger, 'error'>
}

class EnvironmentDelivery {
  readonly listeners = new Set<Listener>()
  /** Der Zusteller, oder keiner ohne Journal; nach `waits` ein neuer Versuch. */
  engine: Promise<DeliveryEngine | undefined>
  /** Das Journal war gerade nicht zu öffnen (`busy`): Solange jemand den Ordner verfolgt, versucht es sich erneut. */
  waits = false
  private current: DeliveryEngine | undefined
  private journal: DeliveryJournal | undefined
  private watch: Disposable | undefined
  private generation = 0
  private timer: NodeJS.Timeout | undefined
  private readonly retry = createRetry(() => {
    this.unwatch()
    this.follow()
  }, Infinity)

  private readonly root: AbsolutePath
  private readonly parts: DeliveryServiceParts
  private readonly observers: ReadonlySet<DeliveryObserver>
  private readonly remember: (id: SessionId) => void
  /** Ordner, in denen ein Notstopp auf ihr Journal wartet. */
  private readonly stopped: Set<AbsolutePath>

  constructor(
    root: AbsolutePath,
    parts: DeliveryServiceParts,
    remember: (id: SessionId) => void,
    observers: ReadonlySet<DeliveryObserver>,
    stopped: Set<AbsolutePath>
  ) {
    this.root = root
    this.parts = parts
    this.observers = observers
    this.remember = remember
    this.stopped = stopped
    this.engine = this.start()
  }

  private start(): Promise<DeliveryEngine | undefined> {
    this.waits = false
    return this.open()
      .catch((error: unknown) => {
        this.parts.log.error('Inbox-Journal öffnen', error)
        return undefined
      })
      .then((engine) => {
        // Ohne Journal meldet kein Zusteller mehr etwas: Wer zusieht, erfährt es hier.
        if (!engine) for (const observer of this.observers) observer.changed(this.root, emptyDeliverySnapshot)
        return engine
      })
  }

  private async open(): Promise<DeliveryEngine | undefined> {
    const journal = await loadDeliveryJournal(this.parts.openJournal, this.root, this.remember)
    if ('reason' in journal) {
      this.waits = journal.reason === 'busy'
      if (this.waits && this.watch) this.retry.later()
      return undefined
    }
    this.retry.stop()
    this.journal = journal
    const engine = new DeliveryEngine(this.root, journal, this.parts, (snapshot) => {
      for (const listener of this.listeners) listener(snapshot)
      for (const observer of this.observers) observer.changed(this.root, snapshot)
    })
    await engine.initialize()
    // Bevor der erste Turn beginnen kann: Der Notstopp kam, als die Pause noch nicht zu speichern war.
    if (this.stopped.delete(this.root)) await engine.manage({ action: 'emergency' })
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
    if (this.waits) this.engine = this.start()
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

  private unwatch(): void {
    this.generation++
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
    this.watch?.dispose()
    this.watch = undefined
  }

  unfollow(): Promise<void> {
    this.unwatch()
    this.retry.stop()
    return this.engine.then((engine) => engine?.suspend()).then(() => undefined)
  }

  async close(): Promise<void> {
    await this.unfollow()
    await (await this.engine)?.close()
  }
}

export function createInboxDelivery(parts: DeliveryServiceParts) {
  const environments = new Map<AbsolutePath, EnvironmentDelivery>()
  const observers = new Set<DeliveryObserver>()
  /** Ordner, deren Notstopp noch auf ihre Warteschlange oder das Speichern wartet, je mit der Zahl der Notstopps. */
  const stopping = new Map<AbsolutePath, number>()
  /** Ordner, in denen ein Notstopp kam, bevor die Zustellung ihr Journal hatte. */
  const stopped = new Set<AbsolutePath>()
  let stops = 0
  const follows = createDeliveryFollows({
    stops: () => stops,
    stopped: (root) => void stopped.add(root),
    changed(root) {
      for (const observer of observers) observer.changed(root, emptyDeliverySnapshot)
    },
    log: parts.log
  })
  let ending = false
  let shutdown: Promise<void> | undefined
  const sessionIds = new Set<SessionId>()
  let inspection: Promise<void> | undefined
  const remember = (id: SessionId): void => {
    sessionIds.add(id)
  }

  function subscribe(root: AbsolutePath, onChange: Listener): Disposable {
    if (ending) return { dispose() {} }
    const entry = environments.get(root) ?? new EnvironmentDelivery(root, parts, remember, observers, stopped)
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
    stops++
    const roots = [...environments]
    for (const [root] of roots) stopping.set(root, (stopping.get(root) ?? 0) + 1)
    for (const [root] of roots) for (const observer of observers) observer.emergency(root)
    const results = await Promise.all(
      roots.map(async ([root, { engine }]) => {
        try {
          const opened = await engine
          if (opened) return await opened.manage({ action: 'emergency' })
          stopped.add(root)
          return unavailable
        } finally {
          const left = (stopping.get(root) ?? 1) - 1
          if (left) stopping.set(root, left)
          else stopping.delete(root)
          const now = (await engine)?.snapshot() ?? emptyDeliverySnapshot
          for (const observer of observers) observer.changed(root, now)
        }
      })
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
    /** Der Weg zu einem Abo aus dem Ordner eines Fensters; gerade gesperrt, holt er es von selbst nach. */
    follow: follows.follow,
    arrived: follows.arrived,
    /**
     * Wird in diesem Stamm nur gerade nicht zugestellt, etwa während eines Commits? Dann versucht es die Zustellung von
     * selbst erneut. Beim gewöhnlichen Öffnen, solange noch niemand abgewiesen wurde, gilt das nicht.
     */
    waits: (root: AbsolutePath): boolean => environments.get(root)?.waits || follows.waits(root),
    observe(observer: DeliveryObserver): Disposable {
      observers.add(observer)
      return { dispose: () => void observers.delete(observer) }
    },
    /** Läuft hier ein Notstopp, dessen Pause noch nicht gespeichert ist? Dann beginnt nichts, was `read` nicht zeigt. */
    stopping: (root: AbsolutePath): boolean => stopping.has(root),
    /**
     * Ist das Journal dieses Ordners nicht verfügbar? Es ließ sich nicht öffnen, oder eine Zeile ging nicht hinein; bis
     * zum Neustart beginnt dann nichts. Ein Ordner, den die Zustellung noch nicht kennt, ist kein solcher Fall, auch
     * keiner, dessen Journal nur gerade gesperrt ist (`waits`).
     */
    async journalFailed(root: AbsolutePath): Promise<boolean> {
      const entry = environments.get(root)
      const engine = await entry?.engine
      return !!entry && !entry.waits && !engine?.snapshot().journalAvailable
    },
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
      follows.dispose()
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
