/**
 * Das Fenster als Aufrufer der Agenten-API (agenten-zugriff/43, E84, E86): Ein Eintrag des Vertrags, der auf eine
 * Operation des Katalogs zeigt (`operationRequest`), geht durch dasselbe Tor und zum selben Handler wie CLI und MCP.
 * Einen Strom abonniert es über `routeOperationStreams`. Den Blick auf sich selbst für den Composer holt `windowGlance`.
 *
 * Nur hier entsteht ein `owner`, aus der Verbindung des Fensters und seiner Umgebung im Register der Fenster, nie aus
 * einer Eingabe (`tests/lint/besitzer-nur-aus-dem-fenster.test.ts`). Das ganze Fenster ist der Nutzer, samt dem Code der
 * Erweiterungen in ihm: Der Hauptprozess kann beide nicht unterscheiden. Darum läuft Code aus einem Ordner erst nach dem
 * Vertrauen (`src/main/ipc/plugins/user-extensions.ts`).
 */
import * as v from 'valibot'
import type { AgentApiReason, AgentCall, AgentStream } from '../../../shared/agent-api/define-operation'
import type { Owner } from '../../../shared/agent-api/caller'
import type { AbsolutePath } from '../../../shared/brands'
import { viewCapture } from '../../../shared/agent-api/operations/see-what-the-human-sees'
import type { OperationAnswer, OperationRequestEntry } from '../../../shared/contract/operation-request'
import { operationStreams } from '../../../shared/contract/operation-streams'
import { Failed } from '../../../shared/failure'
import { holds } from '../../../shared/util/async-iterable'
import { untilAborted } from '../../../shared/util/until-aborted'
import type { AgentApiGate, StreamElement } from '../../agent-api'
import { WindowPart, type ConnectionScope, type ScopeOf } from '../../page/connection-scope'
import { publish } from '../../page/publish'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentServices, KernelServices, NoService } from '../../ports/environment-services'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export interface AgentOperationParts {
  /** Das Tor für ein Fenster; der Schalter `mcpServerMinimap` gilt ihm nicht, er gilt Tür und Server. */
  gate: AgentApiGate['forWindow']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
}

const noEnvironment = { reason: 'no-environment' } as const
const failed = { reason: 'operation-failed' } as const

/**
 * Der Aufrufer hinter einem Fenster. Auf der Startseite hat er keine Umgebung und erreicht nur Operationen für das ganze
 * Profil (agenten-zugriff/48, E217).
 */
function windowCaller({ registry }: Pick<AgentOperationParts, 'registry'>, sender: WindowConnection): Owner {
  const environment = registry.environmentOf(sender)?.path
  return { kind: 'owner', window: sender.id, ...(environment && { environment }) }
}

/** Der Grund des Tors in den Worten des Fensters: Auf der Startseite fehlt die Umgebung, sie ist nicht bloß zu. */
const inWindowWords = <Reason extends string>({ environment }: Owner, reason: Reason) =>
  environment === undefined && reason === 'environment-not-open' ? noEnvironment.reason : reason

/** Bricht ab, sobald das Fenster schließt, neu lädt oder abstürzt; `dispose` meldet vorher ab. */
function whileOpen(scope: ConnectionScope): { signal: AbortSignal } & Disposable {
  const gone = new AbortController()
  const ending: Disposable = { dispose: () => gone.abort() }
  scope.own(ending)
  return { signal: gone.signal, dispose: () => scope.disown(ending) }
}

/**
 * Fragt eine Operation als `owner` am Tor, bis das Fenster fort ist oder den Aufruf mit `until` abbricht; ein Grund kommt
 * in den Worten des Fensters.
 */
export async function askAsWindow(
  parts: AgentOperationParts,
  operation: string,
  input: unknown,
  sender: WindowConnection,
  until?: AbortSignal
) {
  const caller = windowCaller(parts, sender)
  const open = whileOpen(parts.scopeOf(sender))
  const signal = until ? AbortSignal.any([open.signal, until]) : open.signal
  try {
    const answer = await parts.gate.answer({ operation, caller, input, signal })
    return 'reason' in answer ? { ...answer, reason: inWindowWords(caller, answer.reason) } : answer
  } finally {
    open.dispose()
  }
}

/** Der Stand eines Stroms als `owner` am Tor, oder der Grund; danach ist er abbestellt. */
export async function snapshotAsWindow(
  parts: AgentOperationParts,
  operation: string,
  input: unknown,
  sender: WindowConnection
): Promise<{ snapshot: unknown } | { reason: string }> {
  const caller = windowCaller(parts, sender)
  const open = whileOpen(parts.scopeOf(sender))
  try {
    const elements = await parts.gate.subscribe({ operation, caller, input, signal: open.signal })
    if ('reason' in elements) return { reason: inWindowWords(caller, elements.reason) }
    for await (const element of elements) {
      if ('snapshot' in element) return element
      return 'reason' in element ? element : failed
    }
    return failed
  } finally {
    open.dispose()
  }
}

/** Die Route eines Eintrags aus `operationRequest`: ruft seine Operation als `owner` am Tor. */
export function askGate<Op extends AgentCall>(parts: AgentOperationParts, entry: OperationRequestEntry<Op>) {
  return async (
    input: v.InferOutput<Op['input']>,
    sender: WindowConnection,
    until?: AbortSignal
  ): Promise<OperationAnswer<Op>> => {
    const read = v.safeParse(entry.output, await askAsWindow(parts, entry.operation, input, sender, until))
    return read.success ? read.output : failed
  }
}

/** Gründe, die nur sagen, dass mit dem Fenster auch endete, was es fragte. */
const END_REASONS: readonly string[] = [
  'extension-off',
  'environment-not-open',
  noEnvironment.reason,
  'no-window'
] satisfies readonly (AgentApiReason | typeof noEnvironment.reason)[]

/**
 * Der Fehler, mit dem ein Eintrag eine Anfrage ablehnt, wenn das Tor einen Grund nennt, den er nicht kennt. Ist das Fenster
 * inzwischen fort und nennt der Grund nur dieses Ende (`END_REASONS`), ist es `gone` und kein Eintrag im Protokoll. Jeder
 * andere bleibt ein Fehler, etwa ein gescheitertes Schreiben: Davon erführe sonst niemand. Vor der Frage geholt: Lädt die Seite neu, ist ihr Bereich ein anderer.
 */
export function unknownReasonFor({ scopeOf }: Pick<AgentOperationParts, 'scopeOf'>, sender: WindowConnection) {
  const scope = scopeOf(sender)
  return (reason: string): Failed =>
    new Failed(!scope.alive && END_REASONS.includes(reason) ? 'gone' : 'unexpected', reason)
}

// Die vollständige Antwort des Composers bleibt im Hauptprozess bis zur Antwort der IPC-Route.
export async function sendWindowTurn(
  parts: AgentOperationParts,
  sender: WindowConnection,
  windowTurn: import('../../ports/session-turns').WindowTurn
) {
  const caller = windowCaller(parts, sender)
  if (!caller.environment) return { reason: 'missing' as const }
  const open = whileOpen(parts.scopeOf(sender))
  try {
    const { sessionId, commandId, prompt, expectedSequence } = windowTurn.draft
    const input = { session: sessionId, commandId, prompt, ...(expectedSequence !== undefined && { expectedSequence }) }
    await parts.gate.answer({ operation: 'sessions.send', caller, input, signal: open.signal, windowTurn })
    return windowTurn.reply ?? { reason: 'unavailable' as const }
  } finally {
    open.dispose()
  }
}

/**
 * Der Grund einer Operation, wenn er zu den Gründen eines Eintrags mit eigener Antwortform gehört
 * (`client-tokens.*`, `agent-access.*`, agenten-zugriff/44); sonst `undefined`, etwa für `operation-failed`.
 */
export const reasonFrom = <Reason extends string>(reasons: readonly Reason[], reason: string): Reason | undefined =>
  reasons.find((one) => one === reason)

/** Der Blick eines Fensters auf sich selbst als `data:`-URL, oder warum es keinen gibt. */
export type WindowGlance = (page: WindowConnection) => Promise<{ value: string } | { reason: string }>

/**
 * Der Blick für den Verweis „Bild“ im Composer (agenten-zugriff/11): `view.capture` auf das Fenster, aus dem die
 * Nachricht kommt, nicht auf das zuletzt fokussierte. „Seite mitsenden“ zählt dabei nicht, denn der Nutzer hängt das
 * Bild selbst an. Anders als `askGate` endet er nicht mit der Seite: Der Auftrag gehört der Session.
 */
export function windowGlance(parts: Pick<AgentOperationParts, 'gate' | 'registry'>): WindowGlance {
  return async (page) => {
    const caller = windowCaller(parts, page)
    const answer = await parts.gate.answer({ operation: viewCapture.id, caller, input: { window: page.id } })
    if ('reason' in answer) return { reason: inWindowWords(caller, answer.reason) }
    const [image] = answer.images ?? []
    return image ? { value: `data:${image.mimeType};base64,${image.data}` } : { reason: 'capture-failed' }
  }
}

/** Ein Bild einer Operation für das Fenster: ihr Wert und die Bytes, oder ihr Grund. */
type WindowImage<Op extends AgentCall> =
  | { value: v.InferOutput<Op['output']>; mimeType: string; data: Uint8Array }
  | { reason: string }

/** Wie `askGate` für eine Operation mit Bild (workflow-board/71), auch für eines, das für einen Agenten zu groß wäre. */
export function windowImage<Op extends AgentCall>(parts: AgentOperationParts, operation: Op) {
  return async (input: v.InferInput<Op['input']>, sender: WindowConnection): Promise<WindowImage<Op>> => {
    const answer = await askAsWindow(parts, operation.id, input, sender)
    if ('reason' in answer) return { reason: answer.reason }
    const value = v.safeParse(operation.output, answer.value)
    const [image] = answer.images ?? []
    if (!value.success || !image) return failed
    return { value: value.output, mimeType: image.mimeType, data: Buffer.from(image.data, 'base64') }
  }
}

/**
 * Der Stand eines Stroms, einmal gelesen und gleich wieder abbestellt, für eine Route, die nach ihrem Schreiben zeigt,
 * was jetzt gilt (workflow-board/72); `undefined`, wenn es keinen gibt.
 */
export function windowSnapshot<Op extends AgentStream>(parts: AgentOperationParts, operation: Op) {
  return async (
    input: v.InferInput<Op['input']>,
    sender: WindowConnection
  ): Promise<v.InferOutput<Op['snapshot']> | undefined> => {
    const open = whileOpen(parts.scopeOf(sender))
    try {
      const caller = windowCaller(parts, sender)
      const elements = await parts.gate.subscribe({ operation: operation.id, caller, input, signal: open.signal })
      if ('reason' in elements) return undefined
      for await (const element of elements)
        return 'snapshot' in element ? (element.snapshot as v.InferOutput<Op['snapshot']>) : undefined
      return undefined
    } finally {
      open.dispose()
    }
  }
}

/**
 * Ein Strom, der von selbst endet, für eine Route mit einer Antwort (workflow-board/84): `each` erfährt Stand und
 * Änderungen, heraus kommt das letzte davon oder der Grund. Er endet auch mit dem Fenster (`failed`).
 */
export function windowChanges<Op extends AgentStream>(parts: AgentOperationParts, operation: Op) {
  type Element = v.InferOutput<Op['snapshot']> | v.InferOutput<Op['change']>
  return async (
    input: v.InferInput<Op['input']>,
    sender: WindowConnection,
    each: (element: Element) => void
  ): Promise<Element | { reason: string }> => {
    const open = whileOpen(parts.scopeOf(sender))
    try {
      const caller = windowCaller(parts, sender)
      const elements = await parts.gate.subscribe({ operation: operation.id, caller, input, signal: open.signal })
      if ('reason' in elements) return { reason: inWindowWords(caller, elements.reason) }
      let last: Element | undefined
      for await (const element of elements) {
        if ('reason' in element) return element
        if ('ended' in element) break
        last = ('snapshot' in element ? element.snapshot : element.change) as Element
        each(last)
      }
      return last ?? failed
    } finally {
      open.dispose()
    }
  }
}

/**
 * Abonnement eines Fensters bis zum Abbestellen (dateien/97). Der Besitzer des Abos beendet es mit der Seite. Was nach
 * einem Wechsel von Seite oder Umgebung eintrifft, darf nicht mehr hinaus, auch kein Fehler.
 */
export function followWindow<Op extends AgentStream>(parts: AgentOperationParts, operation: Op) {
  type Element = v.InferOutput<Op['snapshot']> | v.InferOutput<Op['change']>
  return (
    input: v.InferInput<Op['input']>,
    sender: WindowConnection,
    each: (element: Element) => void,
    refused: () => void
  ): Disposable => {
    const stop = new AbortController()
    const scope = parts.scopeOf(sender)
    const environment = parts.registry.environmentOf(sender)?.path
    const live = () => !stop.signal.aborted && scope.alive && parts.registry.environmentOf(sender)?.path === environment
    async function forward() {
      const stream = await windowStream(parts, sender, operation.id, input, stop.signal)
      if ('reason' in stream) {
        if (live()) refused()
        return
      }
      for await (const item of stream) {
        if (!live()) return
        if (!holds(stream)) continue
        if ('reason' in item) return refused()
        if ('ended' in item) return
        each(('snapshot' in item ? item.snapshot : item.change) as Element)
      }
    }
    const dispose = () => stop.abort()
    void forward()
      .catch(() => {
        if (live()) refused()
      })
      .finally(dispose)
    return { dispose }
  }
}

export interface WindowServiceParts {
  services: Pick<EnvironmentServices, 'use' | 'until'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

/** Die Dienste der Umgebung, die ein Fenster gerade zeigte, für den Nutzer an ihm. */
export interface EnvironmentOfWindow {
  readonly environment: AbsolutePath
  use<Name extends keyof KernelServices, Result>(
    name: Name,
    run: (service: KernelServices[Name]) => Promise<Result>
  ): Promise<Result | NoService>
  /** Hält einen Dienst, bis `signal` abbricht (dateien/95). */
  until<Name extends keyof KernelServices>(signal: AbortSignal, name: Name): KernelServices[Name] | NoService
}

/**
 * Die Dienste je Umgebung für eine Fensterroute, die noch keine Operation ruft (agenten-zugriff/54). Heraus kommt nur der
 * Dienst, nie der Aufrufer. Die Antwort bleibt bei ihrer Umgebung: So gibt eine Route dort auch dann noch etwas frei,
 * wenn das Fenster schon fort ist oder einen anderen Ordner zeigt.
 */
export function windowServices({ services, registry }: WindowServiceParts) {
  return (sender: WindowConnection): EnvironmentOfWindow | typeof noEnvironment => {
    const caller = windowCaller({ registry }, sender)
    const { environment } = caller
    if (environment === undefined) return noEnvironment
    return {
      environment,
      use: (name, run) => services.use(name, { caller, environment }, run),
      until: (signal, name) => services.until(signal, name, { caller, environment })
    }
  }
}

/** So viele Ströme hat ein Fenster höchstens zugleich, auch solche, die gerade erst öffnen. */
const MOST_STREAMS = 32

/** Ein Abonnement eines Fensters, vom Eintreffen der Anfrage bis zu seinem letzten Element. */
interface WindowStream {
  /** Bricht ab, sobald das Fenster abbestellt oder weg ist. */
  readonly signal: AbortSignal
  /** Wartet auf das nächste `taken`, höchstens bis zum Abbruch. */
  whenTaken(): Promise<void>
  taken(): void
  /** Bestellt ab; es zählt noch, bis sein letztes Element hinaus ist. */
  cancel(): void
  /** Zu Ende: Die Kennung ist wieder frei. */
  release(): void
}

/** Die Abonnements eines Fensters; mit ihm brechen alle ab. */
class WindowStreams implements Disposable {
  private readonly open = new Map<string, WindowStream>()

  find(subscription: string): WindowStream | undefined {
    return this.open.get(subscription)
  }

  /** Belegt die Kennung, bevor das Tor antwortet: Was währenddessen endet oder abbestellt, findet sie schon. */
  start(subscription: string): WindowStream | { reason: 'invalid-input' | 'too-many-streams' } {
    if (this.open.has(subscription)) return { reason: 'invalid-input' }
    if (this.open.size >= MOST_STREAMS) return { reason: 'too-many-streams' }
    const gone = new AbortController()
    let taken = (): void => undefined
    const stream: WindowStream = {
      signal: gone.signal,
      whenTaken: () => untilAborted(new Promise<void>((resolve) => (taken = resolve)), gone.signal, undefined),
      taken: () => taken(),
      cancel: () => gone.abort(),
      release: () => {
        gone.abort()
        this.open.delete(subscription)
      }
    }
    this.open.set(subscription, stream)
    return stream
  }

  dispose(): void {
    for (const stream of this.open.values()) stream.cancel()
  }
}

/**
 * Gibt einen Strom an sein Fenster weiter, ein Element nach dem anderen; an eine neu geladene Seite geht nichts. Endet
 * der Strom zwischen Abholen und Senden, verwirft es das Element wie die Tür (`holds`, STROM-5) und holt das letzte.
 */
async function passOn(
  elements: AsyncIterable<StreamElement>,
  stream: WindowStream,
  emit: (element: StreamElement) => void
): Promise<void> {
  try {
    for await (const element of elements) {
      if (!holds(elements)) continue
      const taken = stream.whenTaken()
      emit(element)
      if ('ended' in element || 'reason' in element) return
      await taken
    }
  } catch {
    emit(failed)
  } finally {
    stream.release()
  }
}

export async function windowStream(
  parts: AgentOperationParts,
  sender: WindowConnection,
  operation: string,
  input: unknown,
  signal: AbortSignal
) {
  const caller = windowCaller(parts, sender)
  if ('reason' in caller) return caller
  return parts.gate.subscribe({ operation, caller, input, signal })
}

/** Die Ströme des Katalogs für Fenster (`operationStreams`), jeder als `owner` am Tor. */
export function routeOperationStreams(router: AppRouter, parts: AgentOperationParts): Disposable {
  const windows = new WindowPart<WindowStreams>()
  /** Nur unter den Abonnements des Absenders: Das eines anderen Fensters findet es nie. */
  const streamOf = (sender: WindowConnection, subscription: string) =>
    windows.find(parts.scopeOf(sender))?.find(subscription)

  const area = router.area(operationStreams, {
    async subscribe({ subscription, operation, input }, sender) {
      const caller = windowCaller(parts, sender)
      const scope = parts.scopeOf(sender)
      const stream = windows.of(scope, () => new WindowStreams()).start(subscription)
      if ('reason' in stream) return stream
      // Die Seite kann schon weg sein, bevor es ihren Bereich gab; dann bräche sonst niemand ab.
      if (!scope.alive) stream.cancel()
      const elements = await parts.gate.subscribe({ operation, caller, input, signal: stream.signal })
      if ('reason' in elements) {
        stream.release()
        return { reason: inWindowWords(caller, elements.reason) }
      }
      void passOn(elements, stream, (element) => {
        if (scope.alive) publish(sender, operationStreams.element, { subscription, element })
      })
      return { ok: true }
    },
    taken: ({ subscription }, sender) => streamOf(sender, subscription)?.taken(),
    unsubscribe: ({ subscription }, sender) => streamOf(sender, subscription)?.cancel()
  })
  return {
    dispose: () => {
      area.dispose()
      windows.dispose()
    }
  }
}

/** Auch das leere Gespräch durchläuft sessions.start. Nur das Fenster kennt den lokalen Ordnerschlüssel. */
export async function startWindowChat(
  parts: AgentOperationParts,
  sender: WindowConnection,
  windowStart: import('../../ports/session-turns').WindowStart
) {
  const caller = windowCaller(parts, sender)
  if (!caller.environment) return { reason: 'missing' as const }
  const open = whileOpen(parts.scopeOf(sender))
  try {
    await parts.gate.answer({
      operation: 'sessions.start',
      caller,
      input: { kind: 'native', provider: windowStart.provider },
      signal: open.signal,
      windowStart
    })
    return windowStart.reply ?? { reason: 'unavailable' as const }
  } finally {
    open.dispose()
  }
}
