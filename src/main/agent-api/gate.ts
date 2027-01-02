import { starterEntrance, privateCaller } from './starter-entrance'
import { windowAction } from './window-action'
/**
 * Das Tor der Agenten-API (agenten-zugriff/14, ADR 0034, Spec Grundsatz 6): Jeder Aufruf, ob über MCP oder später
 * über die lokale Tür der CLI, geht hier durch, in dieser Reihenfolge:
 *
 * 1. Operation im Katalog finden (`unknown-operation`),
 * 2. Aufrufer erkannt (`no-caller`, für ein beendetes Token je Session `access-revoked`; erkannt wird er vor dem Tor,
 *    `CallerOf`, Ticket 15),
 *    dann der Bereich eines Tokens mit Lauf (agenten-zugriff/25): Operationen nur für eigene Läufe gelten aus seinem
 *    Arbeitsordner, die übrigen aus seiner Umgebung samt Worktrees; ein fremder Ordner ist `outside-scope`. Ein Token
 *    aus `claude --bg` wartet hier auf seine Session,
 *    dann, ob die Operation für ihn gedacht ist (`callers`), gleich mit welcher Stufe und ohne Anfrage: eine nur für
 *    eigene Läufe (`no-access`) oder eine nur für den Menschen am Fenster (`human-only`, agenten-zugriff/44),
 *    dann öffnet ein Kern ohne Fenster die Umgebung eines Client-Tokens (`environmentOpen`, agenten-zugriff/47); geht das
 *    nicht, antworten nur Operationen für das ganze Profil (sonst `environment-not-open`). Ein Widerruf sperrt beide,
 *    dann, bei einer Operation einer Kern-Erweiterung, ob diese für seine Umgebung an ist (`extension-off`,
 *    agenten-zugriff/24); vor dem Handler noch einmal, denn der Schalter wirkt sofort,
 * 3. Eingabe nach dem Schema (`invalid-input`),
 * 4. bei einer Operation einer Kern-Erweiterung zuerst der Zugriff in der Umgebung des Aufrufers: Ihr `scope` startet
 *    die Erweiterung, und das soll niemand ohne Stufe auslösen,
 *    dann das Ziel der Operation (`scope` des Handlers: Umgebung des Fensters, „Seite mitsenden“, Eingabe des Nutzers),
 * 5. Zugriff über das Register (`access.check`, Ticket 07), das bei fehlender Stufe die Anfrage anlegt, außer bei
 *    `asksForAccess: false` (Ticket 39); fehlt das Ziel
 *    oder liegt es in einer anderen Umgebung, zuerst der Zugriff in der Umgebung des Aufrufers (`unreachable`), damit
 *    ein Aufrufer ohne Stufe nicht erfährt, ob es das Fenster gibt. Für ein Fenster (`owner`, agenten-zugriff/43) fragt
 *    das Tor das Register nie: Für ihn zählt nur, dass das Ziel in seiner Umgebung liegt (`denied`),
 * 6. erst dann der Handler (`run`), und sein Wert nach dem Ausgabeschema (`operation-failed`).
 *
 * Endet das Token während des Aufrufs, bricht dessen Signal ab, und die Antwort ist `access-revoked`; geht die
 * Kern-Erweiterung der Operation aus, ebenso mit `extension-off`.
 *
 * Einen Strom (agenten-zugriff/38) abonniert `subscribe`, nie `answer`: dieselben Schritte, danach öffnet der Handler
 * seine Quelle (`open`), und das Tor bewacht den Strom bis zu seinem Ende (`./operation-stream.ts`). Er endet, sobald
 * Token, Erteilung oder Erweiterung enden. „Seite mitsenden“ und die Eingabe des Nutzers prüft es nur beim Abonnieren.
 *
 * Tür, MCP-Server und Mini-Brain rufen `answer` und `subscribe`, deren Typ weder `owner` noch `plugin` annimmt. Ein
 * Fenster ruft dieselben Schritte über `forWindow`.
 *
 * **Weiterruf** (agenten-zugriff/48, E161, E210): Der Handler einer Kern-Erweiterung ruft mit `request.call` weiter, als
 * der Aufrufer seiner Anfrage; Arbeit ohne Anfrage und Nutzer-Plugins rufen über `forExtension` als `plugin`. Beides steigt
 * hinter Schritt 2 ein, denn den Ordner eines Tokens prüft das Tor nur am Eingang der äußeren Anfrage. Dafür zählt zuerst,
 * ob die Erweiterung die Operation unter `calls` nennt (sonst `no-access`). Ein Weiterruf erreicht keine Operation nur für
 * eigene Läufe, legt nie eine Anfrage an den Nutzer an und endet spätestens mit der Anfrage, deren Aufrufer er trägt.
 *
 * Ohne Umgebung (Fenster auf der Startseite, Arbeit für das ganze Profil; E217) antworten nur Operationen mit
 * `wholeProfile`, jede andere ist `environment-not-open`.
 *
 * Kein Handler prüft den Zugriff selbst, und keiner läuft ohne ihn. Das Tor wirft nie; ein Wurf des Handlers wird
 * `operation-failed`.
 */
import * as v from 'valibot'
import { checkedReply, needsReadCheck, type Refused } from './checked-reply'
import { hasHolder, type Caller, type HeldCaller, type Owner } from '../../shared/agent-api/caller'
import {
  findOperation,
  isCall,
  isStream,
  type AgentApiReason,
  type AgentCall,
  type AgentOperation,
  type AgentStream,
  type OperationCatalog
} from '../../shared/agent-api/define-operation'
import type { AgentApiAnswer } from '../../shared/agent-api/mcp-face'
import { refusalFields } from '../../shared/agent-api/refusal-detail'
import type { AbsolutePath } from '../../shared/brands'
import { untilAborted } from '../../shared/util/until-aborted'
import { MCP_REPLY_MAX_BYTES } from '../../shared/mcp/tool-content'
import type { McpToolAsker } from '../ports/mcp-endpoint'
import type { Disposable } from '../ports/disposable'
import type { AccessRegister } from './access-register'
import { denied, mayControl, type AccessScope, type AskAccess } from './denied'
import { checkedInput } from './operation-validation'
import type { ContributedOperations } from './contributed-operations'
import { endedStream, openStream, STREAM_BUFFER_BYTES, timedWork, type StreamElement } from './operation-stream'
import {
  withoutLevel,
  type ExtensionOptions,
  type Onward,
  type OnwardCall,
  type OnwardOptions,
  type WithOnward
} from './onward'
import { deviceCatalog } from './device-views'
import { deviceEntrance, type DevicePass, type DeviceParts } from './device-entrance'
import type { AnyOperationHandler, OperationHandler, OperationHandlers, OperationRequest } from './operation-handler'
export type { AnyOperationHandler, OperationHandler, OperationHandlers, StreamHandler } from './operation-handler'
import type { TokenHold } from './token-hold'

/** Warum ein Aufruf keinen Aufrufer hat: kein gültiges Token, oder das Token je Session endete mit seiner Session. */
export type NoCaller = { reason: 'no-caller' | 'access-revoked' }

/** Ein an seinem Token erkannter Aufrufer mit dem Halt des Tokens (`./token-hold.ts`), wenn es eines je Session ist; nie `owner`. */
export type RecognizedCaller = HeldCaller & { readonly hold?: TokenHold }

/** Der Aufrufer zu einem Werkzeugaufruf am Endpunkt, oder `no-caller` (Naht zu Ticket 15) bzw. `access-revoked`. */
export type CallerOf = (asker: McpToolAsker) => RecognizedCaller | NoCaller

import { callerScope, callerScopeNow } from './caller-scope'
export { callerScope, callerScopeNow } from './caller-scope'
/** Öffnet die Umgebung des erkannten Aufrufers, wenn sie es noch nicht ist. Ein fehlender Ordner (`false`) lässt Profilabfragen zu, ein Widerruf sperrt sie. */
export type OpensEnvironment = (caller: Caller) => Promise<boolean | 'access-revoked'>

interface GateParts<C extends OperationCatalog> extends DeviceParts {
  operations: C
  handlers: OperationHandlers<C>
  /**
   * `peek` und `onChange` bewachen einen Strom, `peek` prüft auch eine Operation, die nie anfragt (`asksForAccess`);
   * ohne sie antwortet das Tor dort `operation-failed`.
   */
  access: Pick<AccessRegister, 'check'> & Partial<Pick<AccessRegister, 'peek' | 'onChange'>>
  /** Die Operationen der Kern-Erweiterungen (`./contributed-operations.ts`); ohne nur die des Kerns. */
  contributed?:
    | (Pick<ContributedOperations, 'operations' | 'handlerFor' | 'onChange' | 'instructionsFor'> &
        Partial<Pick<ContributedOperations, 'callsOf' | 'extensionOf'>>)
    | undefined
  /** Ist diese Umgebung gerade offen? Gefragt nur für eine Erweiterung, die eine nennt; ohne gilt keine als offen. */
  isOpen?: ((environment: AbsolutePath) => boolean) | undefined
  /** Nur im Kern aus `minimap serve`; ohne gilt jede Umgebung als offen. */
  environmentOpen?: OpensEnvironment | undefined
  /** Führt einen Handler als benannten Vorgang aus (`MainThreadWatch.during`, remote-control/313). */
  during?: (<T>(operation: string, run: () => T) => T) | undefined
  /** So viel hält ein Strom ungelesen; im Test klein. */
  streamBufferBytes?: number
}

/** Ein Aufruf am Tor: Kennung, erkannter Aufrufer (oder der Grund) und die rohe Eingabe. */
interface GateCall<By = RecognizedCaller | NoCaller> {
  operation: string
  windowStart?: import('../ports/session-turns').WindowStart
  windowTurn?: import('../ports/session-turns').WindowTurn
  caller: By
  input: unknown
  /** Der Ordner des Aufrufs (Arbeitsordner von CLI oder MCP-Prozess), roh; nur ein Token mit Lauf fragt ihn. */
  folder?: string | undefined
  /** Vom Gesicht: Verbindung zur Tür geschlossen, oder Aufruf im MCP-Client abgebrochen. */
  signal?: AbortSignal | undefined
}

type Target = Refused | { handler: AnyOperationHandler; scope: AccessScope<AbsolutePath | undefined> }

const failed = { reason: 'operation-failed' } as const
const revoked = { reason: 'access-revoked' } as const
const foreign = { reason: 'outside-scope' } as const
const off = { reason: 'extension-off' } as const
const notOpen = { reason: 'environment-not-open' } as const
const notYours = { reason: 'no-access' } as const
const humanOnly = { reason: 'human-only' } as const
/** Die Erweiterung nennt die Operation nicht unter `calls`. */
const notNamed = { reason: 'no-access', detail: { rule: 'allowed_value', docs: 'calls' } } as const

/** Wie ein Aufruf nach dem Eingang weitergeht. */
interface Passage {
  /** Das bereits aufgelöste Ziel eines einmaligen Leseaufrufs, für die letzte Prüfung vor der Antwort. */
  readScope?: AccessScope<AbsolutePath | undefined>
  device?: DevicePass
  /** Bricht mit dem Token des Aufrufers ab. */
  ended?: AbortSignal | undefined
  /** Ein Weiterruf: Er fragt das Register nur ohne Wirkung. */
  onward?: boolean
}

/** Ein Aufruf, gleich ob an einem Token erkannt oder aus einem Fenster. */
type AnyCall = GateCall<RecognizedCaller | NoCaller | Owner>

/**
 * Warum die Operation nicht für diesen Aufrufer gedacht ist, gleich mit welcher Stufe; `undefined`, wenn sie es ist. Ein
 * nicht erkannter ist weder ein eigener Lauf noch der Mensch.
 */
function closedTo({ callers }: AgentOperation, caller: Caller | NoCaller): Refused | undefined {
  if ('kind' in caller && caller.kind === 'starter') return notYours
  if (callers === undefined) return undefined
  const known = 'kind' in caller ? caller : undefined
  if (callers === 'device') return known?.kind === 'device' ? undefined : notYours
  if (callers === 'human') return known?.kind === 'owner' ? undefined : humanOnly
  return known?.kind === 'minimap-agent' && known.run ? undefined : notYours
}

/** Nur direkte Profilaufrufe des Fensters können eine Eingabe noch vor dem Ende der Seite sichern. */
function immediate(operation: AgentOperation, caller: Caller) {
  return caller.kind === 'owner' && operation.directWindow && operation.wholeProfile && isCall(operation)
}

/** Der Aufrufer mit seiner Session, sobald der Halt seines Tokens den Aufruf zulässt, sonst der Grund. */
async function admitted(
  { callers }: AgentOperation,
  given: RecognizedCaller | Owner,
  folder: string | undefined,
  signal: AbortSignal
): Promise<Caller | { reason: AgentApiReason }> {
  if (given.kind === 'owner') return given
  const { hold, ...caller } = given
  if (!hold || caller.kind !== 'minimap-agent') return caller
  if (!(await hold.inside(folder, callers === 'own-runs' ? 'run' : 'environment')))
    return hold.ended.aborted ? revoked : foreign
  const session = await hold.session(signal)
  if (hold.ended.aborted) return revoked
  return session ? { ...caller, ...session } : failed
}

/** Bricht ab, wenn das Token des Aufrufers endet; ein Fenster und ein dauerhaftes Token haben kein solches Ende. */
const endOf = (caller: RecognizedCaller | Owner): AbortSignal | undefined =>
  caller.kind === 'owner' ? undefined : caller.hold?.ended

/** Was nach der Prüfung läuft. */
type Go<Op extends AgentOperation, Answer> = (
  operation: Op,
  request: OperationRequest,
  passage: Passage
) => Promise<Answer | Refused>

export function createAgentApiGate<C extends OperationCatalog>(parts: GateParts<C>) {
  // Je Kennung der Handler ihrer Operation (`OperationHandlers`); hier zählt nur die Kennung.
  const kernel = parts.handlers as Readonly<Record<string, AnyOperationHandler | undefined>>
  const { contributed, environmentOpen = async () => true } = parts
  const timed = timedWork(parts.during)
  const operations: OperationCatalog = [...parts.operations, ...(contributed?.operations ?? [])]
  const views = deviceCatalog(operations, kernel)
  /** Der Handler für diese Umgebung; ohne ist die Erweiterung der Operation aus. */
  const handlerFor = (id: string, environment?: AbsolutePath, caller?: Caller) => {
    if (caller?.kind === 'device' && !kernel[id] && contributed?.extensionOf?.(id) !== 'pull-requests') return
    return views.selectHandler(id, kernel[id] ?? contributed?.handlerFor(id, environment), caller?.kind === 'device')
  }

  /**
   * Fehlt das Ziel oder liegt es in einer anderen Umgebung, zählt zuerst der Zugriff in der Umgebung des Aufrufers
   * (wie für ein Ziel dort, mit Anfrage): Wer die Stufe nicht hat, bekommt denselben Grund wie für ein Fenster, das es
   * gibt, und erfährt nicht, ob es eins gibt. Erst mit der Stufe kommt `no-window` oder `outside-scope`, und erst
   * dann die Einzelheit dazu.
   */
  async function unreachable(op: AgentOperation, caller: Caller, refused: Refused, ask: AskAccess): Promise<Refused> {
    const reason = denied(ask, op, caller, await callerScope({ caller }))
    return reason ? { reason } : refusalFields(refused)
  }

  /**
   * Womit eine Operation das Register fragt. Eine mit `asksForAccess: false` fragt es ohne Wirkung, damit keine Anfrage
   * an den Nutzer entsteht (E184), und fällt nie auf `check` zurück. Ein Weiterruf fragt immer so; fehlt ihm die Stufe,
   * ist der Grund `no-access`, auch wenn sie ablief oder endete (E210).
   */
  function askFor({ asksForAccess }: AgentOperation, onward: boolean): AskAccess {
    if (onward) return quietly
    if (asksForAccess === false) return parts.access.peek ?? (() => failed)
    return parts.access.check
  }

  const quietly: AskAccess = (question) => {
    const verdict = parts.access.peek?.(question)
    return verdict ? withoutLevel(verdict) : failed
  }

  /** Der Handler einer Operation einer Kern-Erweiterung, abgebrochen mit `extension-off`, sobald diese ausgeht. */
  async function whileOn(
    id: string,
    { caller, signal }: OperationRequest,
    handle: (signal: AbortSignal) => ReturnType<OperationHandler['run']>
  ) {
    // Eine Operation des Kerns geht nie aus: Ihr Handler bekommt das Signal des Aufrufs selbst.
    if (kernel[id] || !contributed) return handle(signal)
    const gone = new AbortController()
    const watched = contributed.onChange(() => {
      if (!handlerFor(id, caller.environment, caller)) gone.abort()
    })
    try {
      const answer = await handle(AbortSignal.any([signal, gone.signal]))
      return gone.signal.aborted ? off : answer
    } finally {
      watched.dispose()
    }
  }

  /** Der Handler und sein Ziel, sobald der Zugriff darauf gilt, sonst der Grund. */
  function reached(operation: AgentOperation, request: OperationRequest, { onward = false }: Passage) {
    const { caller, signal } = request
    const ask = askFor(operation, onward)
    function check(scope: AccessScope<AbsolutePath | undefined> | Refused): Target | Promise<Refused> {
      if ('reason' in scope) return unreachable(operation, caller, scope, ask)
      const reason = denied(ask, operation, caller, scope)
      if (reason) return reason === foreign.reason ? unreachable(operation, caller, foreign, ask) : { reason }
      // Während das Ziel bestimmt wurde, ging der Aufrufer: Der Handler beginnt nicht mehr, niemand liest den Grund.
      if (signal.aborted) return failed
      const now = handlerFor(operation.id, caller.environment, caller)
      return now ? { handler: now, scope } : off
    }
    function select(local?: AccessScope<AbsolutePath | undefined>) {
      const reason = local && denied(ask, operation, caller, local)
      if (reason) return { reason }
      return handlerFor(operation.id, caller.environment, caller) ?? off
    }
    // Bei Beiträgen gilt zuerst die Stufe am Ort des Aufrufers. Zwischen Zielprüfung und
    // Abschaltwächter darf keine zusätzliche Promise-Kette den Aufruf verschieben.
    async function later(): Promise<Target> {
      const handler = select(kernel[operation.id] ? undefined : await callerScope(request))
      if ('reason' in handler) return handler
      return check(await handler.scope(request))
    }
    if (!immediate(operation, caller)) return later()
    const handler = select(kernel[operation.id] ? undefined : callerScopeNow(request))
    if ('reason' in handler) return handler
    const scope = handler.scope(request)
    return 'then' in scope ? scope.then<Target>(check) : check(scope)
  }

  /**
   * Der Weiterruf für den Handler einer Kern-Erweiterung, als der Aufrufer seiner Anfrage, höchstens bis `until`. Ein
   * Handler des Kerns bekommt keinen.
   */
  function onwardOf({ id }: AgentOperation, caller: Caller, until: AbortSignal): WithOnward {
    const extension = kernel[id] ? undefined : contributed?.extensionOf?.(id)
    if (caller.kind === 'device' || extension === undefined) return {}
    const asCaller = (operation: string, input: unknown, options?: OnwardOptions): OnwardCall => ({
      ...{ operation, input, caller },
      calls: contributed?.callsOf?.(extension, caller.environment) ?? [],
      signal: options?.signal ? AbortSignal.any([until, options.signal]) : until
    })
    return {
      call: (...asked) => onward<AgentCall, AgentApiAnswer>(asCaller(...asked), isCall, run),
      subscribe: (...asked) => onward<AgentStream, AsyncIterable<StreamElement>>(asCaller(...asked), isStream, follow)
    }
  }

  async function run(operation: AgentCall, request: OperationRequest, passage: Passage): Promise<AgentApiAnswer> {
    const pending = reached(operation, request, passage)
    const target = 'then' in pending ? await pending : pending
    if ('reason' in target) return target
    const { handler, scope } = target
    if (!('run' in handler)) return failed
    if (needsReadCheck(operation) && hasHolder(request.caller)) passage.readScope = { ...scope }
    const reason = passage.device?.recheck()
    if (reason) return { reason }
    if (!kernel[operation.id] && handlerFor(operation.id, request.caller.environment, request.caller) !== handler)
      return off
    const done = new AbortController()
    const answer = await whileOn(operation.id, request, async (until) => {
      const further = onwardOf(operation, request.caller, AbortSignal.any([until, done.signal]))
      return timed(operation, request.caller, () => handler.run({ ...request, ...further, signal: until, scope }))
    }).finally(() => done.abort())
    if ('reason' in answer) return answer
    const value = v.safeParse(operation.output, answer.value)
    return value.success ? { ...answer, value: value.output } : failed
  }

  /** Öffnet einen Strom und nennt ihm, woran er sein Ende merkt; `ended` bricht mit dem Token des Aufrufers ab. */
  async function follow(operation: AgentStream, request: OperationRequest, passage: Passage) {
    const { ended } = passage
    const { peek, onChange } = parts.access
    if (!peek || !onChange) return failed
    const target = await reached(operation, request, passage)
    if ('reason' in target) return target
    const { handler, scope } = target
    if (!('open' in handler)) return failed
    const { caller, signal } = request
    const canControl = () => (caller.kind === 'device' ? caller.control : mayControl(peek, caller, scope))
    return openStream<Refused>({
      ...{ operation, signal, timed: <T>(read: () => T) => timed(operation, caller, read) },
      bufferBytes: parts.streamBufferBytes ?? STREAM_BUFFER_BYTES,
      // Die Grenze gilt der Leitung zu einem Agenten; das Fenster zeigt auch ein Board, das größer ist.
      snapshotBytes: hasHolder(caller) || caller.kind === 'device' ? MCP_REPLY_MAX_BYTES : undefined,
      allowed: passage.device?.allowed,
      open: (until) =>
        handler.open({ ...request, ...onwardOf(operation, caller, until), signal: until, scope, canControl }),
      watches: [
        onChange,
        ...(passage.device ? [passage.device.watch] : []),
        ...(contributed ? [contributed.onChange] : [])
      ],
      verdict() {
        const reason = passage.device?.recheck()
        if (reason) return reason
        if (ended?.aborted) return revoked.reason
        if (!handlerFor(operation.id, caller.environment, caller)) return off.reason
        if (caller.kind === 'plugin' && !contributed?.callsOf?.(caller.id, caller.environment)) return off.reason
        return denied(peek, operation, caller, scope)
      }
    })
  }

  /** Warum der Aufrufer die Operation gar nicht erreicht. Hier öffnet der Kern ohne Fenster dessen Umgebung. */
  async function barredFor(operation: AgentOperation, caller: Caller): Promise<Refused | undefined> {
    const closed = closedTo(operation, caller)
    if (closed) return closed
    if (caller.kind === 'device') return handlerFor(operation.id, caller.environment, caller) ? undefined : notYours
    const opened = caller.environment !== undefined && (await environmentOpen(caller))
    if (opened === 'access-revoked') return revoked
    return opened || operation.wholeProfile ? undefined : notOpen
  }

  /** Was nach Eingang und Aufrufer beiden Wegen gemeinsam ist: Eingabe prüfen, dann `go`; ein Wurf ist `operation-failed`. */
  async function passed<Op extends AgentOperation, Answer extends object>(
    operation: Op,
    { caller, input: given, signal }: Omit<OnwardCall, 'operation' | 'calls'>,
    passage: Passage,
    go: Go<Op, Answer>,
    extra: Pick<OperationRequest, 'windowTurn' | 'windowStart'> = {}
  ): Promise<Answer | Refused> {
    const barred = immediate(operation, caller) ? closedTo(operation, caller) : await barredFor(operation, caller)
    if (barred) return barred
    if (!handlerFor(operation.id, caller.environment, caller)) return off
    const input = checkedInput(operation, given)
    if ('reason' in input) return input
    if (passage.device && !passage.device.reserve()) return { reason: 'rate-limited' }
    const request = { caller, input: input.output, signal, device: passage.device, ...extra }
    const answer = await go(operation, request, passage)
    if (passage.ended?.aborted) return revoked
    // Bei einem Strom prüft openStream selbst und meldet die Quelle bei Ablehnung gleich ab.
    if (needsReadCheck(operation) && isCall(operation) && passage.device) {
      if (!(await passage.device.allowed())) return foreign
      const lost = passage.device.recheck()
      if (lost) return { reason: lost }
    }
    return readRefusal(operation, caller, passage) ?? checkedReply(operation, given, answer)
  }

  /** Am aufgelösten Ziel unmittelbar vor der Ausgabe prüfen, ohne eine neue Anfrage anzulegen. */
  function readRefusal(operation: AgentOperation, caller: Caller, passage: Passage): Refused | undefined {
    if (!passage.readScope) return undefined
    const inspect = passage.onward ? quietly : parts.access.peek
    if (!inspect) return failed
    const lost = denied(inspect, operation, caller, passage.readScope)
    return lost ? { reason: lost } : undefined
  }

  /**
   * Der gemeinsame Weg beider Arten: Operation und Aufrufer prüfen, dann `passed`. Jeder Grund geht nur hinaus, wenn die
   * Operation ihn kennt. Eine Operation der anderen Art gibt es hier nicht.
   */
  async function through<Op extends AgentOperation, Answer extends object>(
    call: AnyCall,
    ofKind: (operation: AgentOperation) => operation is Op,
    go: Go<Op, Answer>
  ): Promise<Answer | Refused> {
    const operation = findOperation(operations, call.operation)
    if (!operation || !ofKind(operation)) return { reason: 'unknown-operation' }
    if ('reason' in call.caller) return { reason: call.caller.reason }
    if (privateCaller(call.caller)) return notYours
    const ended = endOf(call.caller)
    const asked = call.signal ?? new AbortController().signal
    const signal = ended ? AbortSignal.any([asked, ended]) : asked
    try {
      const caller = immediate(operation, call.caller)
        ? call.caller
        : await admitted(operation, call.caller, call.folder, signal)
      if ('reason' in caller) return caller
      const extra = caller.kind === 'owner' ? windowAction(operation.id, call) : {}
      return await passed(operation, { caller, input: call.input, signal }, { ended }, go, extra)
    } catch {
      return failed
    }
  }

  /** Der Weg eines Weiterrufs: `calls` und eigene Läufe statt des Eingangs, dann `passed`; mit `signal` ist er zu Ende. */
  async function onward<Op extends AgentOperation, Answer extends object>(
    call: OnwardCall,
    ofKind: (operation: AgentOperation) => operation is Op,
    go: Go<Op, Answer>
  ): Promise<Answer | Refused> {
    const { signal } = call
    const operation = findOperation(operations, call.operation)
    if (!operation || !ofKind(operation)) return { reason: 'unknown-operation' }
    if (!call.calls.includes(operation.id)) return notNamed
    if (operation.directWindow || operation.callers === 'own-runs') return notYours
    if (signal.aborted) return failed
    const answer = passed(operation, call, { onward: true }, go).catch(() => failed)
    return untilAborted<Answer | Refused>(answer, signal, failed)
  }

  /**
   * Eine Erweiterung ruft für sich selbst (Art `plugin`), `id` nennt ihre Instanz (`OperationOffer.extension`): die Arbeit einer Kern-Erweiterung ohne Anfrage und jedes
   * Nutzer-Plugin. Die Umgebung nennt jeder Aufruf, `null` steht für das ganze Profil. Ist die Erweiterung für sie aus,
   * antwortet das Tor `extension-off`, ist sie nicht offen, `environment-not-open`; geht die Erweiterung währenddessen aus,
   * endet der Aufruf.
   */
  function forExtension(id: string): Onward<ExtensionOptions> {
    async function asPlugin<Op extends AgentOperation, Answer extends object>(
      [operation, input, options]: Parameters<Onward<ExtensionOptions>['call']>,
      ofKind: (operation: AgentOperation) => operation is Op,
      go: Go<Op, Answer>
    ): Promise<Answer | Refused> {
      const environment = options?.environment ?? undefined
      const callsNow = () => contributed?.callsOf?.(id, environment)
      const calls = callsNow()
      if (!contributed || !calls) return off
      if (environment !== undefined && !parts.isOpen?.(environment)) return notOpen
      const gone = new AbortController()
      const watched = contributed.onChange(() => {
        if (!callsNow()) gone.abort()
      })
      const signal = options?.signal ? AbortSignal.any([gone.signal, options.signal]) : gone.signal
      const answer = await onward(
        { operation, input, caller: { kind: 'plugin', id, environment }, calls, signal },
        ofKind,
        go
      )
      // Ein Strom läuft weiter; dass die Erweiterung ausgeht, merkt er selbst (`follow`).
      watched.dispose()
      return gone.signal.aborted ? off : answer
    }
    return {
      call: (...asked) => asPlugin<AgentCall, AgentApiAnswer>(asked, isCall, run),
      subscribe: (...asked) => asPlugin<AgentStream, AsyncIterable<StreamElement>>(asked, isStream, follow)
    }
  }

  /**
   * Was ein Aufrufer gerade sieht, in der Folge des Katalogs. Fragt nie nach dem Zugriff: Eine Liste legt keine
   * Anfrage an. Ein nicht erkannter Aufrufer hat keine Umgebung; für ihn zählt nur, welche Erweiterung läuft;
   * Operationen nur für eigene Läufe oder nur für den Menschen sieht er nicht.
   */
  function available(caller: Caller | NoCaller): OperationCatalog {
    const environment = 'reason' in caller ? undefined : caller.environment
    return operations.filter(
      (operation) =>
        (operation.callers === 'device' ? 'kind' in caller && caller.kind === 'owner' : !closedTo(operation, caller)) &&
        handlerFor(operation.id, environment) !== undefined
    )
  }

  /** Die eine Antwort auf einen Aufruf; ein Strom ist hier `unknown-operation`. */
  const answer = (call: AnyCall): Promise<AgentApiAnswer> => through<AgentCall, AgentApiAnswer>(call, isCall, run)

  /**
   * Abonniert einen Strom, oder ergibt den Grund; ein Aufruf ist hier `unknown-operation`. Der Strom endet mit genau
   * einem letzten Element (`StreamElement`). Wer aufhört zu lesen, bricht `signal` ab.
   */
  async function subscribe(call: AnyCall): Promise<AsyncIterable<StreamElement> | Refused> {
    const stream = await through<AgentStream, AsyncIterable<StreamElement>>(call, isStream, follow)
    // Abbestellt, bevor er begann: kein Fehler, sondern dasselbe Ende wie später.
    const early = 'reason' in stream && stream.reason === failed.reason && call.signal?.aborted
    return early ? endedStream() : stream
  }

  return {
    forStarter: starterEntrance(operations),
    forDevice: deviceEntrance(parts.devices, {
      journal: parts.deviceJournal,
      operations: views.operations,
      call: (operation, request, device) => passed<AgentCall, AgentApiAnswer>(operation, request, { device }, run),
      subscribe: (operation, request, device) =>
        passed<AgentStream, AsyncIterable<StreamElement>>(operation, request, { device }, follow)
    }),
    /** Der ganze Katalog, auch mit ausgeschalteten Erweiterungen. */
    operations,
    available,
    /** Was die Anweisung des Servers `minimap` diesem Aufrufer über die Erweiterungen sagt; ohne `undefined`. */
    instructions(caller: Caller | NoCaller): string | undefined {
      if ('reason' in caller) return undefined
      const ids = available(caller).map(({ id }) => id)
      const { environment } = caller
      return (environment && contributed?.instructionsFor(environment, ids).join(' ')) || undefined
    },
    /** Meldet, dass `available` für einen Aufrufer jetzt anders antworten kann. */
    onAvailableChange: (listener: () => void): Disposable =>
      contributed?.onChange(listener) ?? { dispose: () => undefined },
    /** Eine Antwort für einen Aufrufer mit Token. */
    answer: (call: GateCall) => answer(call),
    /** Ein Strom für einen Aufrufer mit Token. */
    subscribe: (call: GateCall) => subscribe(call),
    /** Für eine Erweiterung, die ohne Anfrage ruft (agenten-zugriff/48); nur der Host der Erweiterungen reicht es ihr. */
    forExtension,
    /** Dieselben Schritte für ein Fenster (agenten-zugriff/43); nur die Route des Fensters erzeugt einen `Owner`. */
    forWindow: {
      answer: (call: GateCall<Owner>) => answer(call),
      subscribe: (call: GateCall<Owner>) => subscribe(call)
    }
  }
}

export type AgentApiGate = ReturnType<typeof createAgentApiGate>
