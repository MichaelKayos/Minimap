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
 *    dann, bei einer Operation nur für eigene Läufe (`callers`), ob er einer ist (`no-access`, ohne Anfrage),
 *    dann, bei einer Operation einer Kern-Erweiterung, ob diese für seine Umgebung an ist (`extension-off`,
 *    agenten-zugriff/24); vor dem Handler noch einmal, denn der Schalter wirkt sofort,
 * 3. Eingabe nach dem Schema (`invalid-input`),
 * 4. bei einer Operation einer Kern-Erweiterung zuerst der Zugriff in der Umgebung des Aufrufers: Ihr `scope` startet
 *    die Erweiterung, und das soll niemand ohne Stufe auslösen,
 *    dann das Ziel der Operation (`scope` des Handlers: Umgebung des Fensters, „Seite mitsenden“, Eingabe des Nutzers),
 * 5. Zugriff über das Register (`access.check`, Ticket 07), das bei fehlender Stufe die Anfrage anlegt; fehlt das Ziel
 *    oder liegt es in einer anderen Umgebung, zuerst der Zugriff in der Umgebung des Aufrufers (`unreachable`), damit
 *    ein Aufrufer ohne Stufe nicht erfährt, ob es das Fenster gibt,
 * 6. erst dann der Handler (`run`), und sein Wert nach dem Ausgabeschema (`operation-failed`).
 *
 * Endet das Token während des Aufrufs, bricht dessen Signal ab, und die Antwort ist `access-revoked`; geht die
 * Kern-Erweiterung der Operation aus, ebenso mit `extension-off`.
 *
 * Kein Handler prüft den Zugriff selbst, und keiner läuft ohne ihn. Das Tor wirft nie; ein Wurf des Handlers wird
 * `operation-failed`.
 */
import * as v from 'valibot'
import type { Caller } from '../../shared/agent-api/caller'
import {
  AGENT_API_REASONS,
  findOperation,
  type AgentApiReason,
  type AgentOperation,
  type OperationCatalog,
  type OperationIdOf,
  type OperationOf,
  type ReasonOf
} from '../../shared/agent-api/define-operation'
import type { AgentApiAnswer } from '../../shared/agent-api/mcp-face'
import { refusalFields, type RefusalDetail } from '../../shared/agent-api/refusal-detail'
import type { AbsolutePath } from '../../shared/brands'
import { inputBreach } from '../../shared/interactions/reasons'
import type { McpImage } from '../../shared/mcp/tool-content'
import type { McpToolAsker } from '../ports/mcp-endpoint'
import type { Disposable } from '../ports/disposable'
import type { AccessRegister } from './access-register'
import type { ContributedOperations } from './contributed-operations'
import type { TokenHold } from './token-hold'

/** Warum ein Aufruf keinen Aufrufer hat: kein gültiges Token, oder das Token je Session endete mit seiner Session. */
export type NoCaller = { reason: 'no-caller' | 'access-revoked' }

/** Ein erkannter Aufrufer mit dem Halt seines Tokens (`./token-hold.ts`), wenn es einen Bereich hat. */
export type RecognizedCaller = Caller & { readonly hold?: TokenHold }

/** Der Aufrufer zu einem Werkzeugaufruf am Endpunkt, oder `no-caller` (Naht zu Ticket 15) bzw. `access-revoked`. */
export type CallerOf = (asker: McpToolAsker) => RecognizedCaller | NoCaller

/** Worauf eine Operation zielt, so wie `accessFor` es braucht. */
interface AccessScope {
  environment: AbsolutePath
  /** „Seite mitsenden“ des Fensters (Q2); ohne Fenster `true`. */
  pageIncluded: boolean
  userActive?: boolean
}

interface OperationRequest<Op extends AgentOperation> {
  caller: Caller
  input: v.InferOutput<Op['input']>
  /** Bricht ab, wenn niemand mehr auf die Antwort wartet (agenten-zugriff/30); ein wartender Handler endet dann. */
  signal: AbortSignal
}

/** Ein Grund, wahlweise mit der Einzelheit, was zu korrigieren ist (agenten-zugriff/30). */
type Refusal<Op extends AgentOperation> = { reason: ReasonOf<Op>; detail?: RefusalDetail }

/** Der Wert eines Handlers, vor der Prüfung nach dem Ausgabeschema. */
type HandlerValue<Op extends AgentOperation> = {
  ok: true
  value: v.InferInput<Op['output']>
  /** Die kurze Textfassung neben dem Wert; ohne sie der Wert als JSON. */
  text?: string
  images?: readonly McpImage[]
}

/** Was eine Operation im Hauptprozess tut: ihr Ziel bestimmen, dann, nur mit Zugriff, antworten. */
export interface OperationHandler<Op extends AgentOperation = AgentOperation> {
  scope(request: OperationRequest<Op>): Promise<AccessScope | Refusal<Op>>
  run(request: OperationRequest<Op> & { scope: AccessScope }): Promise<HandlerValue<Op> | Refusal<Op>>
}

/** Je Operation des Katalogs ein Handler; fehlt einer, scheitert das Übersetzen. */
export type OperationHandlers<C extends OperationCatalog> = {
  readonly [Id in OperationIdOf<C>]: OperationHandler<OperationOf<C, Id>>
}

/** Das Ziel einer Operation ohne Fenster: die Umgebung des Aufrufers. */
export const callerScope = async ({ caller }: { caller: Caller }): Promise<AccessScope> => ({
  environment: caller.environment,
  pageIncluded: true
})

interface GateParts<C extends OperationCatalog> {
  operations: C
  handlers: OperationHandlers<C>
  access: Pick<AccessRegister, 'check'>
  /** Die Operationen der Kern-Erweiterungen (`./contributed-operations.ts`); ohne nur die des Kerns. */
  contributed?: Pick<ContributedOperations, 'operations' | 'handlerFor' | 'onChange' | 'instructionsFor'> | undefined
}

/** Ein Aufruf am Tor: Kennung, erkannter Aufrufer (oder der Grund) und die rohe Eingabe. */
interface GateCall {
  operation: string
  caller: RecognizedCaller | NoCaller
  input: unknown
  /** Der Ordner des Aufrufs (Arbeitsordner von CLI oder MCP-Prozess), roh; nur ein Token mit Lauf fragt ihn. */
  folder?: string | undefined
  /** Vom Gesicht: Verbindung zur Tür geschlossen, oder Aufruf im MCP-Client abgebrochen. */
  signal?: AbortSignal | undefined
}

const failed = { reason: 'operation-failed' } as const
const revoked = { reason: 'access-revoked' } as const
const foreign = { reason: 'outside-scope' } as const
const off = { reason: 'extension-off' } as const
const notYours = { reason: 'no-access' } as const

/** Ist die Operation für diesen Aufrufer gedacht, gleich mit welcher Stufe? Ein nicht erkannter ist kein eigener Lauf. */
const open = ({ callers }: AgentOperation, caller: Caller | NoCaller): boolean =>
  callers !== 'own-runs' || ('kind' in caller && caller.kind === 'minimap-agent' && caller.run !== undefined)

/** Die Einzelheit einer Ablehnung samt dem Abschnitt der Dokumentation, den die Operation dazu nennt. */
function explained(operation: AgentOperation, input: unknown, refused: { reason: string; detail?: RefusalDetail }) {
  const { reason, detail } = refused
  const docs = operation.docsFor?.(input, { reason, ...(detail?.path !== undefined && { path: detail.path }) })
  return docs === undefined ? detail : { ...detail, docs }
}

/** Der Aufrufer mit seiner Session, sobald der Halt seines Tokens den Aufruf zulässt, sonst der Grund. */
async function admitted(
  { callers }: AgentOperation,
  { hold, ...caller }: RecognizedCaller,
  folder: string | undefined,
  signal: AbortSignal
): Promise<Caller | { reason: AgentApiReason }> {
  if (!hold || caller.kind !== 'minimap-agent') return caller
  if (!(await hold.inside(folder, callers === 'own-runs' ? 'run' : 'environment')))
    return hold.ended.aborted ? revoked : foreign
  const session = await hold.session(signal)
  if (hold.ended.aborted) return revoked
  return session ? { ...caller, ...session } : failed
}

export function createAgentApiGate<C extends OperationCatalog>(parts: GateParts<C>) {
  // Je Kennung der Handler ihrer Operation (`OperationHandlers`); hier zählt nur die Kennung.
  const kernel = parts.handlers as Readonly<Record<string, OperationHandler | undefined>>
  const { contributed } = parts
  const operations: OperationCatalog = [...parts.operations, ...(contributed?.operations ?? [])]
  /** Der Handler für diese Umgebung; ohne ist die Erweiterung der Operation aus. */
  const handlerFor = (id: string, environment?: AbsolutePath): OperationHandler | undefined =>
    kernel[id] ?? contributed?.handlerFor(id, environment)

  const known = (operation: AgentOperation, reason: string): boolean =>
    Object.hasOwn(operation.reasons, reason) || (AGENT_API_REASONS as readonly string[]).includes(reason)

  /**
   * Fehlt das Ziel oder liegt es in einer anderen Umgebung, zählt zuerst der Zugriff in der Umgebung des Aufrufers
   * (wie für ein Ziel dort, mit Anfrage): Wer die Stufe nicht hat, bekommt denselben Grund wie für ein Fenster, das es
   * gibt, und erfährt nicht, ob es eins gibt. Erst mit der Stufe kommt `no-window` oder `outside-scope`, und erst
   * dann die Einzelheit dazu.
   */
  async function unreachable(
    operation: AgentOperation,
    caller: Caller,
    refused: { reason: string; detail?: RefusalDetail }
  ): Promise<{ reason: string; detail?: RefusalDetail }> {
    const held = parts.access.check({ caller, required: operation.access, ...(await callerScope({ caller })) })
    return 'reason' in held ? { reason: held.reason } : refusalFields(refused)
  }

  /** Der Handler einer Operation einer Kern-Erweiterung, abgebrochen mit `extension-off`, sobald diese ausgeht. */
  async function whileOn(
    id: string,
    { caller, signal }: OperationRequest<AgentOperation>,
    handle: (signal: AbortSignal) => ReturnType<OperationHandler['run']>
  ) {
    // Eine Operation des Kerns geht nie aus: Ihr Handler bekommt das Signal des Aufrufs selbst.
    if (kernel[id] || !contributed) return handle(signal)
    const gone = new AbortController()
    const watched = contributed.onChange(() => {
      if (!handlerFor(id, caller.environment)) gone.abort()
    })
    try {
      const answer = await handle(AbortSignal.any([signal, gone.signal]))
      return gone.signal.aborted ? off : answer
    } finally {
      watched.dispose()
    }
  }

  async function run(operation: AgentOperation, request: OperationRequest<AgentOperation>) {
    const { caller, signal } = request
    if (!kernel[operation.id]) {
      const held = parts.access.check({ caller, required: operation.access, ...(await callerScope({ caller })) })
      if ('reason' in held) return { reason: held.reason }
    }
    const handler = handlerFor(operation.id, caller.environment)
    if (!handler) return off
    const scope = await handler.scope(request)
    if ('reason' in scope) return unreachable(operation, caller, scope)
    const verdict = parts.access.check({ caller, required: operation.access, ...scope })
    if ('reason' in verdict && verdict.reason === 'outside-scope') {
      return unreachable(operation, caller, { reason: verdict.reason })
    }
    if ('reason' in verdict) return { reason: verdict.reason }
    // Während das Ziel bestimmt wurde, ging der Aufrufer: Der Handler beginnt nicht mehr, niemand liest den Grund.
    if (signal.aborted) return failed
    const now = handlerFor(operation.id, caller.environment)
    if (!now) return off
    const answer = await whileOn(operation.id, request, (until) => now.run({ ...request, signal: until, scope }))
    if ('reason' in answer) return answer
    const value = v.safeParse(operation.output, answer.value)
    return value.success ? { ...answer, value: value.output } : failed
  }

  /**
   * Was ein Aufrufer gerade sieht, in der Folge des Katalogs. Fragt nie nach dem Zugriff: Eine Liste legt keine
   * Anfrage an. Ein nicht erkannter Aufrufer hat keine Umgebung; für ihn zählt nur, welche Erweiterung läuft;
   * Operationen nur für eigene Läufe sieht er nicht.
   */
  function available(caller: Caller | NoCaller): OperationCatalog {
    const environment = 'reason' in caller ? undefined : caller.environment
    return operations.filter(
      (operation) => open(operation, caller) && handlerFor(operation.id, environment) !== undefined
    )
  }

  return {
    /** Der ganze Katalog, auch mit ausgeschalteten Erweiterungen. */
    operations,
    available,
    /** Was die Anweisung des Servers `minimap` diesem Aufrufer über die Erweiterungen sagt; ohne `undefined`. */
    instructions(caller: Caller | NoCaller): string | undefined {
      if ('reason' in caller) return undefined
      const ids = available(caller).map(({ id }) => id)
      return contributed?.instructionsFor(caller.environment, ids).join(' ') || undefined
    },
    /** Meldet, dass `available` für einen Aufrufer jetzt anders antworten kann. */
    onAvailableChange: (listener: () => void): Disposable =>
      contributed?.onChange(listener) ?? { dispose: () => undefined },
    async answer(call: GateCall): Promise<AgentApiAnswer> {
      const operation = findOperation(operations, call.operation)
      if (!operation) return { reason: 'unknown-operation' }
      if ('reason' in call.caller) return { reason: call.caller.reason }
      const ended = call.caller.hold?.ended
      const asked = call.signal ?? new AbortController().signal
      const signal = ended ? AbortSignal.any([asked, ended]) : asked
      try {
        const caller = await admitted(operation, call.caller, call.folder, signal)
        if ('reason' in caller) return caller
        if (!open(operation, caller)) return notYours
        if (!handlerFor(operation.id, caller.environment)) return off
        const input = v.safeParse(operation.input, call.input)
        if (!input.success) {
          const { path, rule } = inputBreach(input.issues)
          const refused = { reason: 'invalid-input', detail: { ...(path && { path }), ...(rule && { rule }) } }
          return refusalFields({ ...refused, detail: explained(operation, call.input, refused) })
        }
        const answer = await run(operation, { caller, input: input.output, signal })
        if (ended?.aborted) return revoked
        if (!('reason' in answer)) return answer
        if (!known(operation, answer.reason)) return failed
        return refusalFields({ reason: answer.reason, detail: explained(operation, call.input, answer) })
      } catch {
        return failed
      }
    }
  }
}

export type AgentApiGate = ReturnType<typeof createAgentApiGate>
