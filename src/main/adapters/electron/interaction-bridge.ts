/**
 * Der Rückweg aus dem Interaktionsgast über den Debugger (Auftrag 03,
 * `src/shared/interactions/guest-bridge.ts`): Abfangen der Dateiauswahl und
 * eine Bindung, die nur Text in den Hauptprozess gibt; das SDK steht in jeder
 * HTML-Datei des Pakets (`withGuestSdk`, gesetzt vom Schema). Ankommende
 * Nachrichten zählen nur aus dem Standardkontext des Hauptrahmens; Unterrahmen,
 * isolierte Welten und Kontexte eines alten Dokuments fallen weg. Was gilt,
 * geht als Vorschlag weiter, nie als Antwort. Hängt der Debugger ab, endet der
 * Rückweg mit ihm.
 */
import type { WebContents } from 'electron'
import { BRIDGE_BINDING, readGuestMessage, type GuestProposal } from '../../../shared/interactions/guest-bridge'
import { isRecord } from '../../../shared/util/as-object'

interface BridgeState {
  /** Der Hauptrahmen nach CDP; bis er bekannt ist, zählt keine Nachricht. */
  main: string | undefined
  /** Standardkontexte je Kennung mit ihrem Rahmen. */
  contexts: Map<number, string>
  deliver(proposal: GuestProposal): void
  /** Beginn der laufenden Sekunde und wie viele Nachrichten darin ankamen. */
  window: { start: number; count: number }
}

/** So viele Nachrichten nimmt der Rückweg je Gast und Sekunde höchstens an; mehr fällt weg. */
export const GUEST_MESSAGES_PER_SECOND = 20

/** Zählt die Nachricht; `false`, wenn der Gast in dieser Sekunde schon genug geschickt hat. */
function withinBudget(state: BridgeState): boolean {
  const now = Date.now()
  if (now - state.window.start >= 1_000) state.window = { start: now, count: 0 }
  state.window.count += 1
  return state.window.count <= GUEST_MESSAGES_PER_SECOND
}

const states = new WeakMap<WebContents, BridgeState>()

const frameOf = (value: unknown): { id: string; parentId?: unknown } | undefined =>
  isRecord(value) && typeof value['id'] === 'string' ? { id: value['id'], parentId: value['parentId'] } : undefined

/** Ein Standardkontext mit seinem Rahmen aus `Runtime.executionContextCreated`; andere Kontexte fallen weg. */
function defaultContextOf(value: unknown): { id: number; frameId: string } | undefined {
  if (!isRecord(value) || typeof value['id'] !== 'number') return undefined
  const aux = value['auxData']
  if (!isRecord(aux) || aux['isDefault'] !== true || typeof aux['frameId'] !== 'string') return undefined
  return { id: value['id'], frameId: aux['frameId'] }
}

const contextIdOf = (params: Record<string, unknown>): number | undefined =>
  typeof params['executionContextId'] === 'number' ? params['executionContextId'] : undefined

/** Eine Nachricht des Gasts zählt nur aus dem Standardkontext des bekannten Hauptrahmens. */
function bindingCalled(state: BridgeState, params: Record<string, unknown>): void {
  if (params['name'] !== BRIDGE_BINDING || state.main === undefined) return
  const context = contextIdOf(params)
  if (context === undefined || state.contexts.get(context) !== state.main) return
  if (!withinBudget(state)) return
  const proposal = readGuestMessage(params['payload'])
  if (proposal) state.deliver(proposal)
}

/** Die Ereignisse des Debuggers, die der Rückweg beachtet. */
const handlers: Record<string, (state: BridgeState, params: Record<string, unknown>) => void> = {
  'Page.frameNavigated'(state, params) {
    const frame = frameOf(params['frame'])
    if (frame && frame.parentId === undefined) state.main = frame.id
  },
  'Runtime.executionContextCreated'(state, params) {
    const context = defaultContextOf(params['context'])
    if (context) state.contexts.set(context.id, context.frameId)
  },
  'Runtime.executionContextDestroyed'(state, params) {
    const context = contextIdOf(params)
    if (context !== undefined) state.contexts.delete(context)
  },
  'Runtime.executionContextsCleared'(state) {
    state.contexts.clear()
  },
  'Runtime.bindingCalled': bindingCalled
}

/** Ein Ereignis des Debuggers für den Rückweg; anderes bleibt unbeachtet. */
function observe(state: BridgeState, method: string, params: unknown): void {
  const handler = Object.hasOwn(handlers, method) ? handlers[method] : undefined
  if (handler && isRecord(params)) handler(state, params)
}

/**
 * Setzt am eben angehängten Debugger Dateiauswahl und Bindung. `true`,
 * wenn jeder Schritt stand; sonst `false`, und der Gast gilt als nicht
 * abgeschottet. Ein neues Anhängen setzt alles neu.
 */
export async function installBridge(
  contents: WebContents,
  deliver: (proposal: GuestProposal) => void
): Promise<boolean> {
  const known = states.get(contents)
  const state: BridgeState = known ?? { main: undefined, contexts: new Map(), deliver, window: { start: 0, count: 0 } }
  state.main = undefined
  state.contexts.clear()
  state.deliver = deliver
  const cdp = contents.debugger
  if (!known) {
    states.set(contents, state)
    cdp.on('message', (_event, method: string, params: unknown) => observe(state, method, params))
  }
  // Alle Befehle auf einmal: Vor dem ersten Laden hat der Gast keinen Renderer, CDP hält sie bis zum
  // ersten Dokument zurück (dessen erste Skripte laufen womöglich davor, darum puffert das SDK).
  const sent = [
    cdp.sendCommand('Page.enable'),
    cdp.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true }),
    cdp.sendCommand('Runtime.addBinding', { name: BRIDGE_BINDING }),
    cdp.sendCommand('Page.getFrameTree'),
    cdp.sendCommand('Runtime.enable')
  ]
  try {
    const answers: unknown[] = await Promise.all(sent)
    const tree = answers[3]
    const main = frameOf(isRecord(tree) && isRecord(tree['frameTree']) ? tree['frameTree']['frame'] : undefined)
    // Ein Rahmen, der inzwischen navigierte, kam schon über `Page.frameNavigated`.
    if (!main) return false
    state.main ??= main.id
    return true
  } catch {
    return false
  }
}
