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
import { createDeliveryStarts } from './delivery-starts'
import { createDeliveryStops, type DeliveryStops, type StopParts } from './delivery-stops'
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
  /** Der Nutzer schickte oder startete hier gerade selbst eine Nachricht (`send`, `begin`). */
  permitted?(root: AbsolutePath): void
}
type WatchInbox = (
  root: AbsolutePath,
  listener: (snapshot: InboxSnapshot) => void,
  rests: () => boolean
) => Disposable & { read(awaited?: string): Promise<InboxSnapshot> }

interface DeliveryServiceParts extends DeliveryRuntime, StopParts {
  openJournal: OpenDeliveryJournal & Pick<OpenInboxJournal, 'inspect'>
  watchInbox: WatchInbox
  log: Pick<Logger, 'error'>
}

/** So oft sieht die Zustellung nach, was auf Konto, Session oder Anspruch wartet. */
const BEAT_MS = 30_000

class EnvironmentDelivery {
  readonly listeners = new Set<Listener>()
  /** Wer den Ordner nur offen hält, ohne ihn zu zeigen; alle übrigen Abos stehen für ein Fenster oder den Tray. */
  readonly unseen = new Set<Listener>()
  readonly starts = createDeliveryStarts(() => this.shown())
  /** Der Zusteller, oder keiner ohne Journal; nach `waits` ein neuer Versuch. */
  engine: Promise<DeliveryEngine | undefined>
  /** Das Journal war gerade nicht zu öffnen (`busy`): Solange jemand den Ordner verfolgt, versucht es sich erneut. */
  waits = false
  private current: DeliveryEngine | undefined
  private journal: DeliveryJournal | undefined
  private watch: ReturnType<WatchInbox> | undefined
  private generation = 0
  private refreshedAt = 0
  private timer: NodeJS.Timeout | undefined
  private readonly retry = createRetry(() => {
    this.unwatch()
    this.follow()
  }, Infinity)

  private readonly root: AbsolutePath
  private readonly parts: DeliveryServiceParts
  private readonly observers: ReadonlySet<DeliveryObserver>
  private readonly remember: (id: SessionId) => void
  private readonly stops: DeliveryStops

  constructor(
    root: AbsolutePath,
    parts: DeliveryServiceParts,
    remember: (id: SessionId) => void,
    observers: ReadonlySet<DeliveryObserver>,
    stops: DeliveryStops
  ) {
    this.root = root
    this.parts = { ...parts, starts: this.starts }
    this.observers = observers
    this.remember = remember
    this.stops = stops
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
    await this.stops.settle()
    if (this.stops.isHeld(this.root) && 'ok' in (await engine.manage({ action: 'emergency' })))
      this.stops.release(this.root)
    this.current = engine
    return engine
  }

  /** Bricht die Turns eines offenen Zustellers noch im selben Aufruf ab; nur auf einen, der erst öffnet, wartet er. */
  async emergency(): Promise<DeliveryCommandResult | undefined> {
    return (this.current ?? (await this.engine))?.manage({ action: 'emergency' })
  }

  /** Der Stand dieses Ordners, sobald sein Journal arbeitet. */
  now(): DeliverySnapshot | undefined {
    return this.current?.snapshot()
  }

  /** Zeigt ihn ein Fenster, oder hält der Tray die Inbox im Hintergrund? */
  shown(): boolean {
    return this.listeners.size > this.unseen.size
  }

  /** Ein Fenster kam oder ging, oder der Nutzer schickte etwas. */
  startsChanged(): void {
    void this.current
      ?.startsChanged()
      .catch((error: unknown) => this.parts.log.error('Inbox-Zustellung fortsetzen', error))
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
    const watch = this.parts.watchInbox(this.root, receive, () => this.calm() && this.current?.expects() !== 'soon')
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
      if (!this.rests()) void this.refresh()
    }, BEAT_MS)
    this.timer.unref()
  }

  /**
   * Zeigt ihn kein Fenster, läuft nichts und wartet nichts, was der Nutzer auslöste? Dann gleicht nichts im Takt ab; es
   * wecken der Wächter, `send`, ein Start und wer am Handy nachsieht (`catchUp`).
   */
  private rests(): boolean {
    return this.calm() && !this.current?.expects()
  }

  /** Kein Fenster zeigt ihn, und sein Zusteller arbeitet. */
  private calm(): boolean {
    return !this.shown() && !!this.current
  }

  /** Der Nutzer schickte diese Nachricht. In der Ruhe holte sie sonst niemand, wenn der Wächter sie verpasst. */
  sent(messageId: string): void {
    this.starts.send(messageId)
    this.startsChanged()
    this.written(messageId)
  }

  /** Diese Nachricht des Nutzers liegt auf der Platte: Das Lesemodell sucht sie und hält sie nie für Bestand. */
  written(messageId: string): void {
    const failed = (error: unknown) => this.parts.log.error('Gesendetes lesen', error)
    void this.watch?.read(messageId).catch(failed)
  }

  refresh(): Promise<void> {
    this.refreshedAt = this.parts.now()
    return this.engine
      .then((engine) => engine?.refresh())
      .catch((error: unknown) => this.parts.log.error('Inbox aktualisieren', error))
  }

  /** Holt in der Ruhe nach, was sonst der Takt täte, höchstens so oft wie er. */
  async catchUp(): Promise<void> {
    if (this.rests() && this.parts.now() - this.refreshedAt >= BEAT_MS) await this.refresh()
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
    this.starts.forget()
    this.retry.stop()
    return this.engine.then((engine) => engine?.suspend()).then(() => undefined)
  }

  async close(): Promise<void> {
    await this.unfollow()
    await (await this.engine)?.close()
  }
}

/** Ein Ordner, in dem ein Notstopp begann. */
interface Stopping {
  root: AbsolutePath
  environment: EnvironmentDelivery
  saving: Promise<DeliveryCommandResult | undefined>
}

export function createInboxDelivery(parts: DeliveryServiceParts) {
  const environments = new Map<AbsolutePath, EnvironmentDelivery>()
  const observers = new Set<DeliveryObserver>()
  /** Ordner, deren Notstopp noch auf ihre Warteschlange oder das Speichern wartet, je mit der Zahl der Notstopps. */
  const stopping = new Map<AbsolutePath, number>()
  const isStopping = (root: AbsolutePath): boolean => stopping.has(root)
  const runtime: DeliveryServiceParts = { ...parts, stopping: isStopping }
  /** Was davon noch kein Journal trägt, auch nach einem Neustart. */
  const kept = createDeliveryStops(parts, (root) => {
    const environment = environments.get(root)
    if (!environment?.now()) return false
    void Promise.all(stopAll([[root, environment]]))
    return true
  })
  let stops = 0
  const follows = createDeliveryFollows({
    stops: () => stops,
    stopped: () => void kept.settle(),
    sent: (root, messageId) => send(root, messageId),
    changed(root) {
      const now = environments.get(root)?.now() ?? emptyDeliverySnapshot
      for (const observer of observers) observer.changed(root, now)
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

  /**
   * `unseen`: Der Ordner ist nur offen, kein Fenster zeigt ihn. Dann beginnt nur, was der Nutzer selbst auslöst
   * (`./delivery-starts.ts`). Was schon läuft, geht zu Ende, wenn das Fenster schließt und der Ordner offen bleibt.
   */
  function subscribe(root: AbsolutePath, onChange: Listener, { unseen = false } = {}): Disposable {
    if (ending) return { dispose() {} }
    const entry = environments.get(root) ?? new EnvironmentDelivery(root, runtime, remember, observers, kept)
    environments.set(root, entry)
    const before = entry.shown()
    entry.listeners.add(onChange)
    if (unseen) entry.unseen.add(onChange)
    entry.follow()
    if (entry.shown() !== before) {
      entry.startsChanged()
      // In der Ruhe fiel der Takt aus: Das Fenster zeigt gleich den heutigen Stand.
      if (!before) void entry.refresh()
    }
    return {
      dispose() {
        entry.listeners.delete(onChange)
        entry.unseen.delete(onChange)
        if (!entry.listeners.size) void entry.unfollow()
        else if (!entry.shown() && !unseen) entry.startsChanged()
      }
    }
  }

  /** Hält diese Ordner an: Erst bricht jeder ab, dann merkt sich die App jeden, bis sein Journal die Pause trägt. */
  function stopAll(roots: readonly (readonly [AbsolutePath, EnvironmentDelivery])[]): Promise<DeliveryCommandResult>[] {
    for (const [root] of roots) stopping.set(root, (stopping.get(root) ?? 0) + 1)
    for (const [root] of roots) for (const observer of observers) observer.emergency(root)
    const begun = roots.map(([root, environment]) => ({ root, environment, saving: environment.emergency() }))
    return begun.map((entry) => stopped(entry, kept.hold(entry.root)))
  }

  /** `durable`: Der Notstopp übersteht auch ohne Journal einen Neustart. */
  async function stopped({ root, environment, saving }: Stopping, durable: boolean): Promise<DeliveryCommandResult> {
    try {
      const result = await saving
      // Gerade gesperrt, etwa während eines Commits: Das Journal übernimmt ihn, sobald es sich öffnen lässt.
      if (!result) return durable && environment.waits ? { ok: true } : unavailable
      if ('ok' in result && stopping.get(root) === 1) kept.release(root)
      return result
    } finally {
      await ended(root, environment)
    }
  }

  /** Einer der Notstopps dieses Ordners ist zu Ende. */
  async function ended(root: AbsolutePath, { engine }: EnvironmentDelivery): Promise<void> {
    const left = (stopping.get(root) ?? 1) - 1
    if (left) stopping.set(root, left)
    else stopping.delete(root)
    const now = (await engine)?.snapshot() ?? emptyDeliverySnapshot
    for (const observer of observers) observer.changed(root, now)
  }

  async function emergency(): Promise<DeliveryCommandResult> {
    stops++
    const roots = [...environments]
    const known = stopAll(roots)
    const waiting = kept.holdWaiting(follows.contexts(), new Set(roots.map(([root]) => root)))
    const results = await Promise.all(known)
    return (await waiting) && results.every((result) => 'ok' in result) ? { ok: true } : unavailable
  }

  /** Setzt der Nutzer fort, endet auch ein Notstopp, den die App sich noch merkt; sonst hielte er nach dem Neustart an. */
  async function configure(root: AbsolutePath, settings: DeliverySettings): Promise<DeliveryCommandResult> {
    const engine = await environments.get(root)?.engine
    if (!engine) return unavailable
    const held = !settings.paused && kept.isHeld(root)
    if (held && !kept.release(root)) return unavailable
    const result = await engine.configure(settings)
    if (held && 'reason' in result) kept.hold(root)
    return result
  }
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }
  /** Der Ordner, solange ihn jemand verfolgt. */
  function opened(root: AbsolutePath): EnvironmentDelivery | undefined {
    const entry = environments.get(root)
    return entry?.listeners.size ? entry : undefined
  }
  function send(root: AbsolutePath, messageId: string): boolean {
    const entry = opened(root)
    if (!entry) return false
    entry.sent(messageId)
    for (const observer of observers) observer.permitted?.(root)
    return true
  }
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
     * selbst erneut. Beim gewöhnlichen Öffnen, solange noch niemand abgewiesen wurde, gilt das nicht; auch nicht, wenn
     * nur ein weiteres Fenster wartet, etwa das eines Worktrees, und ein anderes den Stamm schon verfolgt.
     */
    waits(root: AbsolutePath): boolean {
      const entry = environments.get(root)
      return entry?.waits || (!entry?.listeners.size && follows.waits(root))
    },
    /**
     * Der Nutzer schickte diese Nachricht gerade selbst; nur wer für ihn veröffentlicht, ruft das. Auch ohne Fenster
     * beginnt sie dann. Öffnet der Ordner `context` gerade erst, gilt es, sobald seine Zustellung beginnt
     * (`./delivery-follow.ts`); in einem, der nicht offen ist, gilt es nicht.
     */
    send(root: AbsolutePath, messageId: string, context: AbsolutePath): void {
      if (!send(root, messageId)) follows.send(context, root, messageId)
    },
    /** Der Nutzer schrieb diese Nachricht im Fenster: Sie geht auch dann nicht verloren, wenn der Wächter sie verpasst. */
    written(root: AbsolutePath, messageId: string): void {
      opened(root)?.written(messageId)
    },
    /** Der Nutzer startet diese liegende Nachricht an den mitgelieferten Agenten; `false` in einem Ordner, der zu ist. */
    begin(root: AbsolutePath, messageId: string): boolean {
      const entry = opened(root)
      if (!entry) return false
      entry.starts.begin(messageId)
      for (const observer of observers) observer.permitted?.(root)
      return true
    },
    /** Jemand sieht den Stand an, ohne dass ein Fenster ihn zeigt, etwa am Handy. */
    async catchUp(root: AbsolutePath): Promise<void> {
      await opened(root)?.catchUp()
    },
    /** Zeigt diesen Ordner ein Fenster, oder hält der Tray ihn im Hintergrund? */
    shown: (root: AbsolutePath): boolean => environments.get(root)?.shown() ?? false,
    /** Darf der mitgelieferte Agent über diese Nachricht nachdenken (`./delivery-starts.ts`)? */
    mayBegin: (root: AbsolutePath, messageId: string): boolean => opened(root)?.starts.mayBegin(messageId) ?? false,
    observe(observer: DeliveryObserver): Disposable {
      observers.add(observer)
      return { dispose: () => void observers.delete(observer) }
    },
    /** Läuft hier ein Notstopp, dessen Pause noch nicht gespeichert ist? Dann beginnt nichts, was `read` nicht zeigt. */
    stopping: isStopping,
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
    configure,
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
