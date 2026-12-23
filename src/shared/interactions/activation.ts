/**
 * Ob eine Umgebung den MCP-Server `minimap-interactions` bekommt (agent-driven-interactions/10, Q75, Q92):
 * Rangfolge Erweiterung aus (Q87) vor Einstellung der Umgebung vor globaler Vorgabe. Die Erweiterung selbst
 * prüft hier niemand: Ist sie aus, läuft ihr Haupt-Teil nicht, und kein Lauf wird vorbereitet. Gespeichert
 * wird die Wahl der Umgebung in den App-Daten (`interaction-settings.json`), nie in der Konfiguration von Claude.
 */
import * as v from 'valibot'

/** Die Wahl einer Umgebung: der globalen Vorgabe folgen, ein oder aus. */
export const ACTIVATION_CHOICES = ['default', 'on', 'off'] as const
export type ActivationChoice = (typeof ACTIVATION_CHOICES)[number]

/** Woher der wirksame Wert kommt: aus der Wahl der Umgebung oder aus der globalen Vorgabe. */
type ActivationSource = 'environment' | 'default'

export interface Activation {
  active: boolean
  source: ActivationSource
}

/** Die Wahl der Umgebung schlägt die globale Vorgabe; „default“ folgt ihr. */
export function resolveActivation({
  choice,
  globalDefault
}: {
  choice: ActivationChoice
  globalDefault: boolean
}): Activation {
  if (choice === 'default') return { active: globalDefault, source: 'default' }
  return { active: choice === 'on', source: 'environment' }
}

/** Ein gespeicherter Eintrag: `{ enabled: true }` (auch die Saat aus Ticket 05) oder `{ enabled: false }`. */
const storedSchema = v.object({ enabled: v.boolean() })

/** Die Wahl aus einem gespeicherten Eintrag; ohne oder ungültig folgt die Umgebung der Vorgabe. */
export function storedChoiceOf(stored: unknown): ActivationChoice {
  const read = v.safeParse(storedSchema, stored)
  if (!read.success) return 'default'
  return read.output.enabled ? 'on' : 'off'
}

/** Der Eintrag zu einer Wahl; „default“ entfernt ihn. */
export function storedEntryOf(choice: ActivationChoice): { enabled: boolean } | undefined {
  return choice === 'default' ? undefined : { enabled: choice === 'on' }
}
