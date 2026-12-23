/**
 * Der Verteiler (architecture/137): ein Wächter des Adapters je Wurzel statt einem je Verbraucher. Er hat die Form des
 * Ports `FileWatcher`, darum bauen die Verbraucher (Explorer, Vorschau, Board, Vorlagen, Studio, Canvas, Inbox, Reflog,
 * `files.changed`) nichts um; sie bekommen ihn als `AppParts.watcher`. `watch` des Adapters ruft nur er.
 *
 * Wurzeln: Mit `anchor` meldet `environment-watch.ts` den Ordner einer offenen Umgebung an (ein Worktree, den ein
 * Fenster zeigt, ist auch eine); wer darunter beobachtet, hängt an ihrem Wächter. Wer außerhalb beobachtet (etwa ein
 * Worktree an anderer Stelle, das Git-Verzeichnis eines Worktrees oder die Datei eines Browser-Tabs), bekommt einen
 * Wächter mit seiner eigenen Wurzel, über denselben Weg; wer später darüber beobachtet, übernimmt ihn. Ein Verbraucher,
 * dessen Weg durch einen Verweis führt oder der Verweisen folgt, behält seine eigene Wurzel.
 *
 * Die Regel des Wächters ist die Vereinigung der Regeln (`unionRule`), höchstens Tiefe 7. Braucht ein neuer
 * Verbraucher mehr, hängt ein zweiter Wächter mit der weiteren Regel an; bis er `ready` meldet, meldet der alte weiter,
 * danach endet der alte (nichts geht verloren, doppelt darf es sein). Geht ein Verbraucher, bleibt die Regel weit; sie
 * wird erst beim nächsten Neu-Anhängen wieder enger, und mit dem letzten Verbraucher endet der Wächter.
 *
 * Jeder Verbraucher bekommt nur die `touched` seiner Regel, mit Pfaden unter seiner Wurzel, wie er sie nannte; `ready`
 * einmal, sobald der Wächter ihn deckt; `rescan` und `error` bekommen alle. Wechselt ein Verbraucher den Wächter (ein
 * neuer darüber übernimmt), bekommt er `rescan`: Was dazwischen geschah, meldet kein `touched`.
 */
import { dirname, resolve } from 'node:path'
import type { Disposable } from '../ports/disposable'
import type {
  FileWatch,
  FileWatcher,
  WatchEvent,
  WatchRule,
  WatchRegistration,
  WatchInventory
} from '../ports/file-watcher'
import { watchLedger } from './watch-ledger'
import { pathKey, placeUnder, routeTouched, ruleCovers, unionRule, type Placed } from './watch-hub-rules'

interface HubParts {
  /** Der Wächter des Adapters. */
  watcher: FileWatcher
  /** Der Pfad ohne Verweise, `undefined`, wenn es ihn nicht gibt. */
  realpath(path: string): Promise<string | undefined>
}

/** Was ein Verbraucher noch bekommt, sobald der Wächter ihn deckt. */
type Owed = 'ready' | 'rescan'

interface Consumer {
  readonly registration: WatchRegistration
  readonly root: string
  readonly rule: WatchRule
  readonly on: (event: WatchEvent) => void
  closed: boolean
  /** Der Pfad ohne Verweise; fehlt die Wurzel, der des nächsten Ordners darüber mit dem Rest. */
  real: string | undefined
  hub?: Hub | undefined
  placed?: Placed | undefined
  owed?: Owed | undefined
}

/** Ein Wächter des Adapters mit seiner Regel. */
interface OsWatch {
  readonly rule: WatchRule
  watch?: FileWatch
  ready: boolean
}

/** Der Pfad ohne Verweise, aufgelöst; fehlt er, der des nächsten vorhandenen Ordners darüber mit dem Rest. */
async function realOf(path: string, realpath: HubParts['realpath']): Promise<string | undefined> {
  const real = await realpath(path)
  if (real !== undefined) return resolve(real)
  const parent = dirname(path)
  if (parent === path) return undefined
  const above = await realOf(parent, realpath)
  return above === undefined ? undefined : resolve(above, path.slice(parent.length).replace(/^[\\/]/, ''))
}

class Hub {
  readonly id: number
  readonly consumers = new Set<Consumer>()
  private active?: OsWatch | undefined
  private next?: OsWatch | undefined

  readonly root: string
  /** Die Wurzel ohne Verweise; `undefined`, wenn es sie nicht gibt. */
  readonly real: string | undefined
  readonly followLinks: boolean
  private readonly watcher: FileWatcher
  private readonly gone: (hub: Hub) => void

  constructor(
    id: number,
    { root, real, followLinks }: { root: string; real: string | undefined; followLinks: boolean },
    watcher: FileWatcher,
    gone: (hub: Hub) => void
  ) {
    this.id = id
    this.root = root
    this.real = real
    this.followLinks = followLinks
    this.watcher = watcher
    this.gone = gone
  }

  /** Ob der Verbraucher hier hängen kann, und wie. */
  place(consumer: Consumer): Placed | undefined {
    if (this.followLinks) {
      return consumer.rule.followLinks && pathKey(consumer.root) === pathKey(this.root)
        ? { prefix: [], rule: consumer.rule }
        : undefined
    }
    const placed = placeUnder(this.root, consumer.root, consumer.rule)
    if (!placed) return undefined
    // Führt der Weg durch einen Verweis, sähe der Wächter hier nichts davon.
    if (this.real === undefined || consumer.real === undefined) return placed
    return pathKey(resolve(this.real, ...placed.prefix)) === pathKey(consumer.real) ? placed : undefined
  }

  /** Nimmt Verbraucher auf; danach `update`. */
  take(consumer: Consumer, placed: Placed, owed: Owed): void {
    consumer.registration.hub = this.id
    consumer.hub = this
    consumer.placed = placed
    consumer.owed = owed
    this.consumers.add(consumer)
  }

  /** Deckt der Wächter alle, bekommen die Wartenden, was ihnen zusteht; sonst hängt ein weiterer an. */
  update(): void {
    const target = this.next ?? this.active
    const all = [...this.consumers]
    if (target && all.every(({ placed }) => placed && ruleCovers(target.rule, placed))) {
      if (target.ready) queueMicrotask(() => this.settle(target))
      return
    }
    this.start(unionRule(all.flatMap(({ placed }) => (placed ? [placed] : []))))
  }

  leave(consumer: Consumer): void {
    if (consumer.hub !== this) return
    consumer.hub = undefined
    this.consumers.delete(consumer)
    if (this.consumers.size === 0) this.close()
  }

  close(): void {
    this.next?.watch?.close()
    this.active?.watch?.close()
    this.next = this.active = undefined
    this.gone(this)
  }

  private start(rule: WatchRule): void {
    this.next?.watch?.close()
    const os: OsWatch = { rule: this.followLinks ? { ...rule, followLinks: true } : rule, ready: false }
    this.next = os
    os.watch = this.watcher.watch(this.root, os.rule, (event) => this.received(os, event))
  }

  /** Der Wächter `os` ist der aktuelle und bereit: Wer noch wartet, bekommt `ready` oder `rescan`. */
  private settle(os: OsWatch): void {
    if (os !== this.active || !os.ready) return
    for (const consumer of this.consumers) {
      const { owed } = consumer
      if (!owed || consumer.closed) continue
      consumer.owed = undefined
      consumer.on({ kind: owed })
    }
  }

  private received(os: OsWatch, event: WatchEvent): void {
    if (os !== this.active && os !== this.next) return
    if (event.kind === 'ready') return this.ready(os)
    for (const consumer of [...this.consumers]) for (const one of this.eventsFor(consumer, event)) consumer.on(one)
  }

  /** Ein neuer Wächter ist bereit: Er löst den alten ab. */
  private ready(os: OsWatch): void {
    os.ready = true
    if (os === this.next) {
      if (this.active !== os) this.active?.watch?.close()
      this.active = os
      this.next = undefined
    }
    this.settle(os)
  }

  /** Was ein Verbraucher aus einer Meldung bekommt: `error` jeder, sonst nur, wer schon `ready` hatte. */
  private eventsFor(consumer: Consumer, event: Exclude<WatchEvent, { kind: 'ready' }>): WatchEvent[] {
    if (consumer.closed || consumer.hub !== this) return []
    if (event.kind === 'error') return [event]
    if (consumer.owed || !consumer.placed) return []
    return event.kind === 'rescan'
      ? [event]
      : routeTouched({ hubRoot: this.root, root: consumer.root, placed: consumer.placed }, event.path)
  }
}

interface WatchHubs extends FileWatcher {
  inventory: WatchInventory
  anchor(root: string): Disposable
}

/** Der Verteiler über dem Wächter des Adapters; einmal im Zusammenbau. */
export function createWatchHubs({ watcher, realpath }: HubParts): WatchHubs {
  const hubs = new Map<string, Hub>()
  let hubId = 0
  const ledger = watchLedger()
  const anchors = new Map<string, { count: number; real: Promise<string | undefined> }>()
  const keyOf = (root: string, followLinks: boolean): string => `${followLinks ? 'L' : 'N'}${pathKey(root)}`

  /** Die Wurzeln vom Ordner `root` aufwärts, bis zur obersten. */
  function upwards(root: string): string[] {
    const list = [resolve(root)]
    for (let parent = dirname(list[0]!); parent !== list.at(-1); parent = dirname(parent)) list.push(parent)
    return list
  }

  function hubAt(root: string, real: string | undefined, followLinks: boolean): Hub {
    const key = keyOf(root, followLinks)
    const known = hubs.get(key)
    if (known) return known
    const hub = new Hub(++hubId, { root: resolve(root), real, followLinks }, watcher, (closed) => {
      if (hubs.get(key) === closed) hubs.delete(key)
    })
    hubs.set(key, hub)
    if (!followLinks) absorb(hub)
    return hub
  }

  /** Ein neuer Wächter übernimmt die Verbraucher der Wächter darunter. */
  function absorb(hub: Hub): void {
    for (const other of hubs.values()) {
      if (other === hub || other.followLinks || !placeUnder(hub.root, other.root, { depth: 0 })) continue
      for (const consumer of [...other.consumers]) {
        const placed = hub.place(consumer)
        if (!placed) continue
        other.consumers.delete(consumer)
        hub.take(consumer, placed, consumer.owed ?? 'rescan')
      }
      if (other.consumers.size === 0) other.close()
    }
  }

  /** Der oberste Wächter über dem Verbraucher, an dem er hängen kann. */
  function hubAbove(consumer: Consumer): [Hub, Placed] | undefined {
    for (const root of upwards(consumer.root).reverse()) {
      const hub = hubs.get(keyOf(root, !!consumer.rule.followLinks))
      const placed = hub?.place(consumer)
      if (hub && placed) return [hub, placed]
    }
    return undefined
  }

  /** Die oberste angemeldete Wurzel über dem Verbraucher, an deren Wächter er hängen kann. */
  function anchorAbove(consumer: Consumer, anchored: { root: string; real: string | undefined }[]) {
    if (consumer.rule.followLinks) return undefined
    const above = anchored
      .filter(({ root }) => placeUnder(root, consumer.root, consumer.rule))
      .sort((a, b) => a.root.length - b.root.length)
    for (const { root, real } of above) {
      const hub = hubAt(root, real, false)
      const placed = hub.place(consumer)
      if (placed) return [hub, placed] as const
      // Hier passt er nicht; übernommen hat der Wächter vielleicht andere.
      if (hub.consumers.size === 0) hub.close()
      else hub.update()
    }
    return undefined
  }

  /** Ein Wächter mit der eigenen Wurzel des Verbrauchers. */
  function ownHub(consumer: Consumer): [Hub, Placed] {
    const hub = hubAt(consumer.root, consumer.real, !!consumer.rule.followLinks)
    return [hub, hub.place(consumer) ?? { prefix: [], rule: consumer.rule }]
  }

  async function join(consumer: Consumer): Promise<void> {
    const [real, anchored] = await Promise.all([
      realOf(consumer.root, realpath),
      Promise.all([...anchors].map(async ([root, anchor]) => ({ root, real: await anchor.real })))
    ])
    if (consumer.closed) return
    consumer.real = real
    // Der oberste Wächter darüber, dann die oberste angemeldete Wurzel, sonst die eigene.
    const [hub, placed] = hubAbove(consumer) ?? anchorAbove(consumer, anchored) ?? ownHub(consumer)
    hub.take(consumer, placed, 'ready')
    hub.update()
  }

  return {
    inventory: ledger.read,
    watch(root, rule, on, source) {
      const registration = ledger.start(root, rule, source)
      const consumer: Consumer = {
        root,
        rule,
        registration,
        closed: false,
        real: undefined,
        on(event) {
          registration.last = { at: Date.now(), kind: event.kind }
          on(event)
        }
      }
      void join(consumer)
      return {
        close() {
          if (consumer.closed) return
          consumer.closed = true
          ledger.end(registration)
          consumer.hub?.leave(consumer)
        }
      }
    },
    anchor(root) {
      const key = resolve(root)
      const known = anchors.get(key) ?? {
        count: 0,
        real: realpath(key).then((real) => (real === undefined ? undefined : resolve(real)))
      }
      known.count += 1
      anchors.set(key, known)
      let released = false
      return {
        dispose() {
          if (released) return
          released = true
          known.count -= 1
          if (known.count === 0 && anchors.get(key) === known) anchors.delete(key)
        }
      }
    }
  }
}
