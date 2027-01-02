/** Der Vertrag zwischen Katalog, Tor und den Handlern im Kern. */
import type * as v from 'valibot'
import type { Caller, CallerInEnvironment } from '../../shared/agent-api/caller'
import type {
  AgentCall,
  AgentOperation,
  AgentStream,
  OperationCatalog,
  OperationOf,
  ReasonOf
} from '../../shared/agent-api/define-operation'
import type { RefusalDetail } from '../../shared/agent-api/refusal-detail'
import type { McpImage } from '../../shared/mcp/tool-content'
import type { AccessScope } from './denied'
import type { WithOnward } from './onward'
import type { StreamSource } from './operation-stream'

/** Der Aufrufer, wie ein Handler ihn sieht: Ohne Umgebung kommt er nur zu einer Operation für das ganze Profil. */
type CallerFor<Op extends AgentOperation> = Op extends { wholeProfile: true } ? Caller : CallerInEnvironment

export interface OperationRequest<Input extends v.GenericSchema = v.GenericSchema, By extends Caller = Caller> {
  device?: import('./device-entrance').DevicePass | undefined
  windowStart?: import('../ports/session-turns').WindowStart
  windowTurn?: import('../ports/session-turns').WindowTurn
  caller: By
  input: v.InferOutput<Input>
  /** Bricht ab, wenn niemand mehr auf die Antwort wartet (agenten-zugriff/30); ein wartender Handler endet dann. */
  signal: AbortSignal
}

/** Ein Grund, wahlweise mit der Einzelheit, was zu korrigieren ist (agenten-zugriff/30). */
export type CallRefusal<Reason extends string> = { reason: Reason; detail?: RefusalDetail }

/** Das Ziel, wie es der Operation zusteht: ohne Umgebung nur für das ganze Profil. */
type ScopeFor<Op extends AgentOperation> = AccessScope<CallerFor<Op>['environment']>

// Ein Ziel ohne weitere Abfrage ist sofort bekannt. So kann das Fenster die Eingabe vor dem Ende der Seite sichern.
type Target<Op extends AgentOperation> = ScopeFor<Op> | CallRefusal<ReasonOf<Op>>

/** Der Wert eines Handlers, vor der Prüfung nach dem Ausgabeschema. */
type HandlerValue<Op extends AgentCall> = {
  ok: true
  value: v.InferInput<Op['output']>
  /** Die kurze Textfassung neben dem Wert; ohne sie der Wert als JSON. */
  text?: string
  images?: readonly McpImage[]
}

/** Was ein Aufruf im Hauptprozess tut: sein Ziel bestimmen, dann, nur mit Zugriff, antworten. */
export interface OperationHandler<Op extends AgentCall = AgentCall> {
  /** Der Handler liefert eine pfadfreie Geräteansicht (E219). */
  device?: true | import('./device-views').DeviceView
  scope(request: OperationRequest<Op['input'], CallerFor<Op>>): Target<Op> | Promise<Target<Op>>
  run(
    request: OperationRequest<Op['input'], CallerFor<Op>> & WithOnward & { scope: ScopeFor<Op> }
  ): Promise<HandlerValue<Op> | CallRefusal<ReasonOf<Op>>>
}

/** Was ein Strom im Hauptprozess tut: sein Ziel bestimmen, dann, nur mit Zugriff, seine Quelle öffnen. */
export interface StreamHandler<Op extends AgentStream = AgentStream> {
  device?: true | import('./device-views').DeviceView
  scope(request: OperationRequest<Op['input'], CallerFor<Op>>): Target<Op> | Promise<Target<Op>>
  /** `signal` bricht ab, sobald der Strom endet; angemeldet und gelesen wird die Quelle erst danach. */
  open(
    request: OperationRequest<Op['input'], CallerFor<Op>> &
      WithOnward & { scope: ScopeFor<Op>; canControl?: () => boolean }
  ): Promise<StreamSource<v.InferInput<Op['snapshot']>, v.InferInput<Op['change']>> | CallRefusal<ReasonOf<Op>>>
}

/** Der Handler einer Operation, gleich welcher Art; er nimmt den weitesten Fall, einen Aufrufer ohne Umgebung. */
export type AnyOperationHandler =
  | OperationHandler<AgentCall & { readonly wholeProfile: true }>
  | StreamHandler<AgentStream & { readonly wholeProfile: true }>

/** Je Operation des Katalogs der Handler ihrer Art; fehlt einer, scheitert das Übersetzen. */
export type OperationHandlers<C extends OperationCatalog> = {
  readonly [Id in Extract<C[number], AgentCall>['id']]: OperationHandler<Extract<OperationOf<C, Id>, AgentCall>>
} & {
  readonly [Id in Extract<C[number], AgentStream>['id']]: StreamHandler<Extract<OperationOf<C, Id>, AgentStream>>
}
