/**
 * Einem Ding folgen (architecture/91): Die App liest es, wenn sich etwas getan
 * haben kann, und meldet es, wenn es anders ist als zuletzt. Zwei Wege:
 *
 * - `follow`: Meldungen von außen (meist der Port `FileWatcher`) rufen
 *   `touch`. Gesammelt wird mit `collect`; es liest immer nur ein Lesen zur
 *   Zeit, und was währenddessen kam, liest es danach noch einmal (veraltet-Marke).
 *   Ein gleicher Stand bleibt still; jeder gemeldete bekommt den nächsten Zähler.
 * - `poll`: Ohne Meldungen sieht die App selbst nach, mit einem günstigen Blick
 *   (etwa dem Stand einer Datei). Nur wenn der Blick anders ist, liest sie.
 *   Solange sich nichts ändert, sieht sie seltener nach (`pollDelay`).
 *
 * Ohne Node und Electron; Zeitgeber und Uhr sind die des Prozesses.
 */
import { collect } from './collect'

interface FollowOptions<T> {
  /** Liest den Stand. Wirft es, geht nichts hinaus, und `failed` erfährt es. */
  read(): Promise<T>
  /** Gleich wie der zuletzt gemeldete: Es geht nichts hinaus. */
  same(previous: T, next: T): boolean
  /** Meldet einen neuen Stand mit seinem Zähler. */
  publish(value: T, revision: number): void
  /** So lange sammelt es Meldungen mindestens, bevor es liest. */
  collectMs: number
  /**
   * Dauert das Lesen lange, sammelt es so viel Mal die Dauer des letzten
   * Lesens. So belegt auch ein großes Ding, an dem ständig etwas geschieht,
   * den Prozess nicht ganz. Standard 0.
   */
  pausePerRead?: number
  /**
   * Kam während des Lesens eine Meldung, ist der Stand vielleicht schon alt:
   * Er geht nur hinaus, wenn der letzte länger als `holdMs` her ist. So bleibt
   * auch bei ständigen Änderungen nichts stehen. Standard 0: Er geht immer.
   */
  holdMs?: number
  /** Der Zähler des nächsten Stands. Standard: einer je Folgen, ab 1. */
  revision?: () => number
  /** Ein Wurf aus `read` oder `publish`. */
  failed(error: unknown): void
}

export interface Follower {
  /** Es kann sich etwas getan haben: lesen nach der Sammelzeit. */
  touch(): void
  /** Gleich lesen, oder nach dem laufenden Lesen. Endet mit diesem Lesen. */
  refresh(): Promise<void>
  /**
   * Jetzt lesen und melden, und darauf warten: Ein laufendes Lesen endet erst,
   * dann liest es ohne Sammelzeit. Gesammelte Meldungen deckt dieses Lesen ab.
   * Endet, wenn der Stand gemeldet ist (oder das Lesen warf).
   */
  now(): Promise<void>
  /**
   * Der zuletzt gemeldete Stand gilt nicht mehr, etwa weil ein anderer Ordner
   * gezeigt wird: Ein laufendes Lesen meldet nichts, das nächste in jedem Fall.
   */
  forget(): void
  /** Ab jetzt wird nichts mehr gelesen oder gemeldet. */
  close(): void
}

export function follow<T>(options: FollowOptions<T>): Follower {
  const { read, same, publish, collectMs, pausePerRead = 0, holdMs = 0, failed } = options
  let counted = 0
  const nextRevision = options.revision ?? (() => ++counted)
  /** Das laufende Lesen samt Melden. */
  let reading: Promise<void> | undefined
  /** Während des Lesens kam eine Meldung. */
  let stale = false
  let closed = false
  let readMs = 0
  let sent: { value: T } | undefined
  let sentAt = -Infinity
  /** Zählt Meldungen: Ein Lesen, das eine überholt hat, ist vielleicht alt. */
  let touches = 0
  /** Zählt `forget`: Ein Lesen von davor meldet nichts. */
  let generation = 0
  // Nicht neu starten: Bei ständigen Änderungen käme sonst nie etwas an.
  const collector = collect(
    () => Math.max(collectMs, pausePerRead * readMs),
    () => void run()
  )

  function touch(): void {
    if (closed) return
    touches++
    collector.touch()
  }

  /** Liest einmal; `undefined`, wenn es warf. */
  async function readOnce(): Promise<{ value: T } | undefined> {
    const startedAt = performance.now()
    try {
      return { value: await read() }
    } catch (error) {
      failed(error)
      return undefined
    } finally {
      readMs = performance.now() - startedAt
    }
  }

  /** Ob ein Stand hinausgeht, dessen Lesen bei diesem Stand der Zähler begann. */
  function due(result: { value: T }, began: { touches: number; generation: number }): boolean {
    if (began.generation !== generation) return false
    const overtaken = began.touches !== touches && Date.now() - sentAt < holdMs
    return !overtaken && !(sent && same(sent.value, result.value))
  }

  function send(result: { value: T }): void {
    sent = result
    sentAt = Date.now()
    try {
      publish(result.value, nextRevision())
    } catch (error) {
      failed(error)
    }
  }

  /** Immer nur eins zur Zeit, damit kein alter Stand den neuen überholt. */
  async function run(): Promise<void> {
    if (closed) return
    if (reading) {
      stale = true
      return
    }
    reading = readAndSend()
    await reading
  }

  async function readAndSend(): Promise<void> {
    const began = { touches, generation }
    const result = await readOnce()
    reading = undefined
    if (closed) return
    if (result && due(result, began)) send(result)
    if (stale) {
      stale = false
      touch()
    }
  }

  return {
    touch,
    refresh: run,
    async now() {
      while (reading) await reading
      collector.cancel()
      await run()
    },
    forget() {
      sent = undefined
      generation++
    },
    close() {
      closed = true
      collector.cancel()
    }
  }
}

/** So lange ohne Änderung sieht `poll` im Grundabstand nach. */
const POLL_QUIET_MS = 5_000
/** So lange ohne Änderung, bis `poll` im längsten Abstand nachsieht. */
const POLL_RESTING_MS = 30_000

/**
 * Der Abstand bis zum nächsten Nachsehen: der Grundabstand `ms`, solange sich
 * vor kurzem etwas geändert hat; nach `POLL_QUIET_MS` ohne Änderung das
 * Doppelte, nach `POLL_RESTING_MS` das Vierfache. Eine Änderung gilt sofort
 * wieder im Grundabstand.
 */
function pollDelay(ms: number, quietForMs: number): number {
  if (quietForMs < POLL_QUIET_MS) return ms
  return quietForMs < POLL_RESTING_MS ? 2 * ms : 4 * ms
}

interface PollOptions<S> {
  /**
   * Der günstige Blick, an dem sich eine Änderung zeigt, etwa der Stand einer
   * Datei. `undefined`: jetzt nicht, etwa während die App selbst schreibt.
   */
  look(): Promise<S | undefined>
  /** Gleicher Blick wie zuletzt übernommen: nichts zu tun. Standard `Object.is`. */
  same?(previous: S, next: S): boolean
  /**
   * Der Blick ist anders: lesen und melden. `live()` ist falsch, sobald
   * beendet wurde; dann nichts mehr melden. `false`: verworfen, beim nächsten
   * Nachsehen noch einmal.
   */
  apply(seen: S, live: () => boolean): Promise<boolean>
  /** Der Blick blieb gleich: Was er nicht zeigt, etwa der Inhalt einer Datei, kann trotzdem anders sein. */
  unchanged?(): void
  /** Der Grundabstand, siehe `pollDelay`. */
  ms: number
  /** Ein Wurf aus `look` oder `apply`; danach wird weiter nachgesehen. */
  failed(error: unknown): void
}

interface Poller {
  /** Nicht bis zum nächsten Abstand warten. */
  now(): void
  close(): void
}

/** Sieht gleich nach, dann wiederholt, bis `close`. Gleich bleibt still. */
export function poll<S>({ look, same = Object.is, apply, unchanged, ms, failed }: PollOptions<S>): Poller {
  let closed = false
  let running = false
  /** `now` während des Nachsehens: gleich danach noch einmal. */
  let again = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let seen: { value: S } | undefined
  let changedAt = Date.now()
  const live = (): boolean => !closed

  /** Ein Blick; ist er anders, lesen. */
  async function lookOnce(): Promise<void> {
    try {
      const next = await look()
      if (closed || next === undefined) return
      if (seen && same(seen.value, next)) {
        unchanged?.()
        return
      }
      // Auch ein verworfenes Lesen ist eine Änderung: weiter im Grundabstand.
      changedAt = Date.now()
      if (await apply(next, live)) seen = { value: next }
    } catch (error) {
      failed(error)
    }
  }

  async function check(): Promise<void> {
    if (closed) return
    if (running) {
      again = true
      return
    }
    running = true
    clearTimeout(timer)
    timer = undefined
    await lookOnce()
    running = false
    if (closed) return
    // `now` kam währenddessen: gleich noch einmal. Sonst erst danach, so überholt kein Nachsehen das vorige.
    if (again) {
      again = false
      void check()
    } else timer = setTimeout(() => void check(), pollDelay(ms, Date.now() - changedAt))
  }
  void check()

  return {
    now() {
      void check()
    },
    close() {
      closed = true
      clearTimeout(timer)
      timer = undefined
    }
  }
}
