/**
 * Die Funktionen eines gespeicherten Werkzeugs (agent-driven-interactions/23; Q69, auswahlseiten.md „Die Seite
 * läuft lokal und bleibt ohne Agent lesbar. Funktionen mit Agentenbedarf zeigen ihre Abhängigkeit und den Zustand
 * der Verbindung“). Rein: was ein Baustein im App-Rahmen (Q89) lokal kann und was einen Agenten braucht.
 *
 * Geeignet als Werkzeug ist nur ein Baustein, den der Rahmen selbst rendert; eine Custom-Seite läuft in einem Gast
 * mit Paket und Prüfung und ist hier nicht geeignet.
 */
import type { FrameItem } from './frame'

export type ToolFunction =
  | 'view'
  | 'draft'
  | 'learn'
  | 'selftest'
  | 'navigate'
  | 'versions'
  | 'send'
  | 'research'
  | 'share'
  | 'objection'
  | 'followup'
  | 'comment'
  | 'live'

/** Was nur mit einer Verbindung zum Agenten geht: Ereignisse an ihn oder Lesen durch ihn. */
const AGENT_FUNCTIONS: ReadonlySet<ToolFunction> = new Set([
  'send',
  'research',
  'share',
  'objection',
  'followup',
  'comment',
  'live'
])

export const needsAgent = (fn: ToolFunction): boolean => AGENT_FUNCTIONS.has(fn)

/** Ob sich die Seite als Werkzeug speichern lässt: ein Baustein im Rahmen. */
export const suitsAsTool = (item: Pick<FrameItem, 'block'>): boolean => item.block !== undefined

/** Die Funktionen eines Werkzeugs, lokale zuerst; ohne Baustein keine. */
export function toolFunctions(item: Pick<FrameItem, 'block' | 'purpose'>): ToolFunction[] {
  if (!suitsAsTool(item)) return []
  const own: ToolFunction[] =
    item.block === 'quiz'
      ? ['learn', 'selftest', 'share', 'objection']
      : item.block === 'report'
        ? ['followup']
        : item.block === 'architecture'
          ? ['navigate']
          : ['draft', 'send', 'live', ...(item.block === 'grilling' ? (['research'] as const) : [])]
  const all: ToolFunction[] = ['view', 'versions', ...own, 'comment']
  return [...all.filter((fn) => !needsAgent(fn)), ...all.filter(needsAgent)]
}
