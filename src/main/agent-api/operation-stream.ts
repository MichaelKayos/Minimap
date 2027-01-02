/**
 * Ein laufender Strom der Agenten-API (agenten-zugriff/38, Zielarchitektur Entscheidungen 76, 104 und 107): zuerst die
 * Momentaufnahme mit ihrer Folgenummer, danach die Änderungen in Folge, bis er endet. Das Tor (`./gate.ts`) prüft den
 * Aufrufer beim Abonnieren und reicht hierher, woran es merkt, dass der Strom nicht mehr laufen darf. Von Tür und
 * Fenster weiß dieses Modul nichts: Es gibt Elemente heraus, eines je Abruf.
 *
 * - **Folge:** Erst anmelden, dann die Momentaufnahme lesen. Änderungen, die sie schon enthält (`seq` nicht größer),
 *   fallen weg. Kennt die Quelle den Punkt nicht mehr, ab dem der Aufrufer lesen wollte, sagt sie `missed`. Die Folgenummern vergibt die Quelle; sie steigen, müssen aber nicht lückenlos sein.
 * - **Rückstand:** Ungelesene Änderungen warten bis `bufferBytes`. Darüber fallen alle weg, und das nächste Element ist
 *   eine neue Momentaufnahme mit `missed`, gelesen erst beim Abruf, damit sie nicht im Puffer veraltet.
 * - **Ende:** Ab dem Moment, in dem Token, Erteilung, Erweiterung oder der Zuhörer enden, ist die Quelle abgemeldet und
 *   der Puffer leer; heraus kommt noch genau ein Element, der Grund (`{ reason }`) oder nach dem Abbestellen
 *   `{ ended: true }`. Vor jedem Element fragt der Strom noch einmal selbst (`verdict`): Ein Zeitgeber kann zu spät
 *   kommen, etwa nach dem Ruhezustand. Er fragt nie neu um Zugriff an. Hält der Leser ein Element zurück, weil die
 *   Verbindung voll ist, fragt er vor dem Schreiben `holds`: Nach dem Ende gilt nur noch das letzte Element.
 * - **Fertig:** Eine Quelle, deren Arbeit ein Ende hat (ein Import, workflow-board/84), sagt es selbst. Anders als bei jedem
 *   anderen Ende geht davor noch alles hinaus, was sie gemeldet hat.
 */
import * as v from 'valibot'
import type { Caller } from '../../shared/agent-api/caller'
import type { AgentApiReason, AgentOperation, AgentStream } from '../../shared/agent-api/define-operation'
import type { RefusalDetail } from '../../shared/agent-api/refusal-detail'
import type { HeldLines } from '../../shared/util/async-iterable'
import { untilAborted } from '../../shared/util/until-aborted'
import type { Disposable } from '../ports/disposable'

/**
 * Benennt jeden Vorgang für Protokoll und Aufzeichnung; Anfragen vom Handy stehen für sich (remote-control/361). Ohne
 * Wächter läuft er einfach.
 */
export const timedWork =
  (during: <T>(name: string, run: () => T) => T = (_, run) => run()) =>
  <T>({ id }: AgentOperation, { kind }: Caller, run: () => T): T =>
    during(kind === 'device' ? `phone:${id}` : id, run)

/** So viele Byte ungelesener Änderungen hält ein Strom, bevor er sie durch eine neue Momentaufnahme ersetzt. */
export const STREAM_BUFFER_BYTES = 1024 * 1024

/** Ein Stand oder eine Änderung mit der Folgenummer der Quelle. */
interface Numbered<T> {
  readonly seq: number
  readonly value: T
}

/** Die Momentaufnahme; `missed`: Davor fehlt etwas, das die Quelle nicht mehr nachreichen kann (agenten-zugriff/42). */
interface Snapshot<T> extends Numbered<T> {
  readonly missed?: true
}

/** Woraus ein Strom liest; ein Handler gibt je Abonnement eine. */
export interface StreamSource<State = unknown, Change = unknown> {
  /** Der Stand jetzt. Er enthält jede Änderung, die vor diesem Aufruf gemeldet wurde. */
  snapshot(): Snapshot<State> | Promise<Snapshot<State>>
  /** Der Leser fragt nach dem nächsten Element. Quellen mit eigener Flusssteuerung dürfen wieder liefern. */
  allowNext?(): void
  /** Meldet jede Änderung mit steigender Folgenummer, bis zum Abmelden. */
  subscribe(
    listener: (change: Numbered<Change> & { prepare?: () => Promise<Change> }) => void,
    fail?: () => void
  ): Disposable
  /**
   * Meldet, dass hinter der Quelle nichts mehr kommt, weil die Umgebung schloss; der Strom endet dann mit
   * `environment-not-open` statt still offen zu bleiben (workflow-board/71). Mit `finished` ist stattdessen ihre Arbeit
   * getan, mit `failed` brach sie ab: Der Strom schickt noch, was er hält, und endet dann mit `ended` oder
   * `operation-failed`. Ohne sie endet die Quelle nie von selbst.
   */
  onEnd?(listener: (how?: 'finished' | 'failed') => void): Disposable
}

/** Ein Element des Stroms; `ended` und `reason` sind immer das letzte. */
export type StreamElement =
  | { readonly seq: number; readonly missed?: true; readonly snapshot: unknown }
  | { readonly seq: number; readonly change: unknown }
  | StreamEnd
type StreamEnd = { readonly ended: true } | { readonly reason: AgentApiReason }

interface StreamParts<Refused> {
  operation: Pick<AgentStream, 'snapshot' | 'change'>
  /** Öffnet die Quelle; `signal` bricht ab, sobald der Strom endet. */
  open(signal: AbortSignal): Promise<StreamSource | Refused>
  /** Warum der Strom jetzt enden muss; `undefined`, solange er laufen darf. Ohne Wirkung. */
  verdict(): AgentApiReason | undefined
  /** Geräte prüfen das Ziel erneut nach dem Öffnen und vor der Auslieferung, auch bei gepufferten Änderungen. */
  allowed?: (() => Promise<boolean>) | undefined
  /** Je eine Anmeldung, die sagt, dass `verdict` jetzt anders antworten kann. */
  watches: readonly ((changed: () => void) => Disposable)[]
  /** Bricht ab, wenn niemand mehr zuhört. */
  signal: AbortSignal
  bufferBytes: number
  /** Führt das Lesen einer Momentaufnahme als benannten Vorgang aus (remote-control/361). */
  timed?: (<T>(run: () => T) => T) | undefined
  /** So groß darf eine Momentaufnahme sein, sonst `reply-too-large`; ohne Angabe jede (das Fenster, workflow-board/71). */
  snapshotBytes?: number | undefined
}

/** Das letzte Element ohne Grund: abbestellt, oder die Quelle ist fertig. */
const cancelled = { ended: true } as const
const failed = { reason: 'operation-failed' } as const
const environmentClosed = { reason: 'environment-not-open' } as const

/** Ein Strom, den der Aufrufer abbestellte, bevor er begann. */
export async function* endedStream(): AsyncGenerator<StreamElement> {
  yield cancelled
}

/** Die Größe eines Elements als JSON; ohne, wenn es sich nicht schreiben lässt. */
function bytesOf(element: StreamElement): number | undefined {
  try {
    return Buffer.byteLength(JSON.stringify(element))
  } catch {
    return undefined
  }
}

/**
 * Öffnet einen Strom und bewacht ihn von da an. Ergibt den Grund, wenn er gar nicht erst beginnt. Wer nicht bis zum
 * letzten Element liest, bricht `signal` ab oder verlässt die Schleife (`return`); beides meldet die Quelle ab.
 */
export async function openStream<Refused extends { reason: string; detail?: RefusalDetail }>(
  parts: StreamParts<Refused>
): Promise<HeldLines<StreamElement> | AsyncIterable<StreamElement> | Refused | { reason: AgentApiReason }> {
  const { operation, signal, bufferBytes, snapshotBytes, timed = (run) => run() } = parts
  const life = new AbortController()
  const watched: Disposable[] = []
  const queue: {
    element: { seq: number; change: unknown }
    bytes: number
    prepare?: (() => Promise<unknown>) | undefined
  }[] = []
  let queued = 0
  let seen = Number.NEGATIVE_INFINITY
  /** Vor dem nächsten Element fehlt eine Momentaufnahme: am Anfang, oder weil Änderungen wegfielen. */
  let behind: 'start' | 'missed' | undefined = 'start'
  let wake = (): void => undefined
  /**
   * `told`: Das letzte Element ist abgeholt; nur dieses gilt nach dem Ende noch. `last`: Die Quelle ist fertig; so endet
   * der Strom, sobald nichts mehr wartet.
   */
  const state: { end?: StreamEnd; told?: true; last?: StreamEnd } = {}

  function end(how: StreamEnd): void {
    if (state.end) return
    state.end = how
    discard()
    signal.removeEventListener('abort', check)
    life.abort()
    wake()
    for (const one of watched.splice(0)) {
      try {
        one.dispose()
      } catch {
        // Ein Wurf beim Abmelden darf den Rufer nicht treffen: Er beendet vielleicht gerade noch andere Ströme.
      }
    }
  }

  /** Die Quelle endet: weil die Umgebung schloss, gleich, sonst erst nach dem, was noch wartet. */
  function ended(how?: 'finished' | 'failed'): void {
    if (!how) return end(environmentClosed)
    state.last = how === 'finished' ? cancelled : failed
    wake()
  }

  function discard(): void {
    queue.length = 0
    queued = 0
  }

  function check(): void {
    if (state.end) return
    const reason = parts.verdict()
    if (reason) end({ reason })
    else if (signal.aborted) end(cancelled)
  }

  /** Nimmt eine Änderung der Quelle an. Fehlt noch eine Momentaufnahme, enthält diese sie schon. */
  function report({ seq, value, prepare }: Numbered<unknown> & { prepare?: () => Promise<unknown> }): void {
    if (state.end || behind || seq <= seen) return
    seen = seq
    const change = v.safeParse(operation.change, value)
    const element = change.success ? { seq, change: change.output } : undefined
    const bytes = element && bytesOf(element)
    if (!element || bytes === undefined) return end(failed)
    if (queued + bytes > bufferBytes) {
      discard()
      behind = 'missed'
    } else {
      queue.push({ element, bytes, prepare })
      queued += bytes
    }
    wake()
  }

  function take() {
    const first = queue.shift()
    queued -= first?.bytes ?? 0
    return first
  }

  /** Erst beim Abruf sensible Felder nach aktueller Berechtigung ergänzen. Der Puffer
   * enthält nur die öffentliche Änderung und bleibt auch bei langsamer Pfadprüfung begrenzt. */
  async function nextChange(): Promise<StreamElement | undefined> {
    const first = take()
    if (!first?.prepare) return first?.element
    const raw = await untilAborted(first.prepare(), life.signal, undefined)
    const value = v.safeParse(operation.change, raw)
    if (!value.success) return void end(failed)
    const element = { seq: first.element.seq, change: value.output }
    if ((bytesOf(element) ?? Infinity) > bufferBytes) return void end({ reason: 'reply-too-large' })
    return element
  }

  async function nextSnapshot(source: StreamSource): Promise<StreamElement | undefined> {
    const fellBehind = behind === 'missed'
    // Ab hier zählt wieder jede Änderung: Läuft der Puffer beim Lesen über, folgt gleich noch eine Momentaufnahme.
    behind = undefined
    const read = await untilAborted(
      timed(async () => source.snapshot()),
      life.signal,
      undefined
    )
    if (state.end) return undefined
    if (!read) return void end(failed)
    const value = v.safeParse(operation.snapshot, read.value)
    if (!value.success) return void end(failed)
    const missed = fellBehind || read.missed === true
    const element = { seq: read.seq, ...(missed && { missed }), snapshot: value.output }
    if (snapshotBytes !== undefined) {
      const bytes = bytesOf(element)
      if (bytes === undefined) return void end(failed)
      if (bytes > snapshotBytes) return void end({ reason: 'reply-too-large' })
    }
    seen = Math.max(seen, read.seq)
    while (queue[0] && queue[0].element.seq <= read.seq) take()
    return element
  }

  async function checkTarget(allowed: () => Promise<boolean>) {
    if (!state.end) {
      try {
        const valid = await untilAborted(allowed(), life.signal, false)
        check()
        if (!valid) end({ reason: 'outside-scope' })
      } catch {
        end(failed)
      }
    }
    return state.end
  }

  function pendingElement(source: StreamSource) {
    if (behind) return nextSnapshot(source)
    if (queue.length) return nextChange()
  }

  function waitForChange() {
    if (state.last) return void end(state.last)
    return new Promise<void>((resolve) => (wake = resolve))
  }

  async function* elements(source: StreamSource): AsyncGenerator<StreamElement> {
    for (;;) {
      // Bei leerer Schlange ohne weiteres await die nächste Benachrichtigung abonnieren.
      const pending = pendingElement(source)
      const element = pending && (await pending)
      if (!element && !state.end) await waitForChange()
      if (element && parts.allowed) await checkTarget(parts.allowed)
      check()
      if (state.end) {
        state.told = true
        yield state.end
        return
      }
      if (element) {
        yield element
        if (!state.end) source.allowNext?.()
      }
    }
  }

  // Die Wächter stehen, bevor die Quelle öffnet: Was in der Zwischenzeit endet, geht so nicht verloren.
  signal.addEventListener('abort', check, { once: true })
  for (const watch of parts.watches) watched.push(watch(check))
  check()
  const source = state.end
    ? failed
    : await untilAborted<StreamSource | Refused | typeof failed>(
        timed(async () => parts.open(life.signal)),
        life.signal,
        failed
      )
  if (state.end) return 'reason' in state.end ? state.end : endedStream()
  if ('reason' in source) {
    end(cancelled)
    return source
  }
  try {
    if (source.onEnd) watched.push(source.onEnd(ended))
    watched.push(source.subscribe(report, () => end(failed)))
  } catch {
    end(failed)
    return failed
  }
  if (parts.allowed) {
    // Noch hat der Aufrufer keinen Iterator, den er bei Verlust des Zugangs schließen könnte.
    const rejected = await checkTarget(parts.allowed)
    if (rejected) return 'reason' in rejected ? rejected : endedStream()
  }
  const lines = elements(source)
  return {
    holds() {
      check()
      return !state.end || state.told === true
    },
    [Symbol.asyncIterator]: () => ({
      next: () => lines.next(),
      return() {
        end(cancelled)
        return lines.return(undefined)
      }
    })
  }
}
