/**
 * Die Ergebnisse der Kernwerkzeuge (vertrag.md, Kernwerkzeuge), wie sie in
 * `structuredContent` stehen. Jeder Controller baut sie mit diesen Funktionen,
 * damit Fake und echter Controller dieselbe Form liefern. `create_interaction`
 * und `wait_for_response` geben eine `InteractionView` aus `delivery.ts`.
 */
import { AGENT_API_SERVER } from '../agent-api/server-identity'
import { DOCS_VERSION } from './docs/paths'
import { CONTRACT_VERSION, type InteractionEvent } from './events'
import { interactionIdFrom, type InteractionId } from './ids'
import { INTERACTION_TOOLS } from './mcp'
import { MAX_WAIT_MS, type Interaction, type InteractionState } from './interaction'
import { LEVELS, PURPOSES, WAIT_MODES, type Level, type Purpose, type WaitMode } from './purposes'
import { QUICK_TYPE_NAMES } from './quick'
import { CLOSE_REASONS } from './reasons'
import { interactionLink } from './terminal-link'

/** get_state, update_interaction und close_interaction: der freigegebene Stand ohne Inhalt und Entwürfe. */
interface StateView {
  interactionId: InteractionId
  version: number
  revision: number
  state: InteractionState
  purpose: Purpose
  mode: WaitMode
  level: Level
  title?: string
  /** ISO-Zeitpunkt des Ablaufs, falls gesetzt. */
  expiresAt?: string
  /** Letzte freigegebene Sequenz. */
  sequence: number
  acknowledged: number
}

export function stateView(interaction: Interaction): StateView {
  return {
    interactionId: interaction.id,
    version: interaction.version,
    revision: interaction.revision,
    state: interaction.state,
    purpose: interaction.purpose,
    mode: interaction.mode,
    level: interaction.level,
    ...(interaction.title !== undefined && { title: interaction.title }),
    ...(interaction.expiresAt !== undefined && { expiresAt: new Date(interaction.expiresAt).toISOString() }),
    sequence: interaction.events.length,
    acknowledged: interaction.acknowledged
  }
}

/** get_response: Ereignisse nach `afterSequence`, der nächste Cursor und der bestätigte Stand. */
export interface ResponsePage {
  interactionId: InteractionId
  events: readonly InteractionEvent[]
  cursor: number
  acknowledged: number
}

/** list_interactions: eigene Interaktionen einer Seite; `next` ist der Cursor der Folgeseite. */
export interface ListPage {
  interactions: readonly StateView[]
  next?: string
}

/** So viele Interaktionen hat eine Seite von list_interactions höchstens. */
export const LIST_PAGE_SIZE = 50

/** Welche Zwecke, Modi, Stufen und Inhaltstypen (`content.type`) ein Controller wirklich umsetzt. */
export interface CapabilityScope {
  purposes: readonly Purpose[]
  modes: readonly WaitMode[]
  levels: readonly Level[]
  contentTypes: readonly string[]
}

/** Die Inhaltstypen, die der Vertrag selbst prüft: die Custom-Seite und die registrierten Kurztypen (`quick/index.ts`). */
export const CONTENT_TYPES: readonly string[] = ['custom', ...QUICK_TYPE_NAMES]

const FULL_SCOPE: CapabilityScope = {
  purposes: PURPOSES,
  modes: WAIT_MODES,
  levels: LEVELS,
  contentTypes: CONTENT_TYPES
}

/**
 * get_capabilities: was dieser Server kann, in derselben Form für jeden
 * Controller. Ein Controller nennt mit `scope` nur, was er umsetzt
 * (agent-driven-interactions/04); ohne `scope` alles aus dem Vertrag. `docs` ist die Fassung von get_docs (46):
 * Ein Agent, der sie kennt, liest `quick/<typ>` nicht neu.
 */
export function interactionCapabilities(scope: CapabilityScope = FULL_SCOPE) {
  return {
    contract: CONTRACT_VERSION,
    docs: DOCS_VERSION,
    server: AGENT_API_SERVER.name,
    tools: [...INTERACTION_TOOLS],
    purposes: [...scope.purposes],
    modes: [...scope.modes],
    levels: [...scope.levels],
    contentTypes: [...scope.contentTypes],
    closeReasons: [...CLOSE_REASONS],
    limits: { maxWaitMs: MAX_WAIT_MS, listPageSize: LIST_PAGE_SIZE }
  }
}

/**
 * create_interaction: das Ergebnis mit dem Verweis `minimap://interaction/<id>` (`link`), den der Agent im Terminal
 * ausgibt (agent-driven-interactions/34); ein Grund bleibt, wie er ist.
 */
export function withTerminalLink<A extends { value: object } | { reason: string }>(answer: A): A {
  if (!('value' in answer)) return answer
  const raw = 'interactionId' in answer.value ? answer.value.interactionId : undefined
  const id = typeof raw === 'string' ? interactionIdFrom(raw) : undefined
  return id ? { ...answer, value: { ...answer.value, link: interactionLink(id) } } : answer
}
