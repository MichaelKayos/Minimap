/**
 * Ob eine Umgebung den MCP-Server `minimap-interactions` bekommt (Q75, Ticket 10): lokal in
 * `userData/interaction-settings.json`, ein Eintrag je Umgebung (`{ enabled: true }` ein, `{ enabled: false }`
 * aus), ohne Eintrag gilt die globale Vorgabe (Einstellung `interactionsDefault` der Erweiterung, aus ohne
 * Angabe). Rangfolge nach Q92: Erweiterung aus vor Umgebung vor Vorgabe; ist die Erweiterung aus, läuft dieser
 * Teil nicht. Die Konfiguration von Claude bleibt unberührt. Ein ungültiger Eintrag gilt als ohne Eintrag.
 *
 * Dokumentierte Saat (E2E, Ticket 05): `{ "<Pfad der Umgebung>": { "enabled": true } }` in
 * `interaction-settings.json` der App-Daten schaltet eine Umgebung ein, gleich wie die Vorgabe steht.
 */
import {
  resolveActivation,
  storedChoiceOf,
  storedEntryOf,
  type Activation,
  type ActivationChoice
} from '../../shared/interactions/activation'
import type { InteractionAccessState } from '../../shared/contract/interaction-access'
import type { FolderDocument } from '../ports/interaction-profile'

interface InteractionSettings {
  /** Die gespeicherte Wahl der Umgebung. */
  choice(environmentPath: string): ActivationChoice
  /** Speichert die Wahl; `unsaved`, wenn sie danach nicht gelesen wird (Schreiben scheiterte, steht im Protokoll). */
  setChoice(environmentPath: string, choice: ActivationChoice): { ok: true } | { reason: 'unsaved' }
  /** Was gilt, mit Herkunft. */
  activation(environmentPath: string): Activation
  /** Bekommt ein Lauf dieser Umgebung den Server? */
  enabled(environmentPath: string): boolean
  /** Einschalten wie die Saat aus Ticket 05; ausschalten nimmt die Wahl der Umgebung zurück. */
  setEnabled(environmentPath: string, enabled: boolean): void
}

export function createInteractionSettings(
  /** Je Umgebung die Wahl (`InteractionProfile.settings`). */
  entries: FolderDocument,
  /** Die globale Vorgabe; ohne aus. */
  globalDefault: () => boolean = () => false
): InteractionSettings {
  const choice = (environmentPath: string) => storedChoiceOf(entries.read(environmentPath))
  const activation = (environmentPath: string) =>
    resolveActivation({ choice: choice(environmentPath), globalDefault: globalDefault() })
  function setChoice(environmentPath: string, next: ActivationChoice) {
    entries.update(environmentPath, () => storedEntryOf(next))
    return choice(environmentPath) === next ? ({ ok: true } as const) : ({ reason: 'unsaved' } as const)
  }
  return {
    choice,
    setChoice,
    activation,
    enabled: (environmentPath) => activation(environmentPath).active,
    setEnabled: (environmentPath, enabled) => void setChoice(environmentPath, enabled ? 'on' : 'default')
  }
}

/**
 * Der Stand für ein Fenster (`interactionAccess.state`) und das Wählen (`choose`): `available` sagt, ob dieser
 * Build einen Lauf vorbereiten kann; ohne gilt keine Umgebung als aktiv. `changed` hört jede gespeicherte Wahl.
 */
export function interactionAccessOf(
  settings: InteractionSettings,
  parts: { available: boolean; globalDefault(): boolean; changed(): void }
) {
  function state(environmentPath: string): InteractionAccessState {
    const { active, source } = settings.activation(environmentPath)
    return {
      choice: settings.choice(environmentPath),
      globalDefault: parts.globalDefault(),
      active: parts.available && active,
      source,
      available: parts.available
    }
  }
  return {
    state,
    choose(environmentPath: string, choice: ActivationChoice): InteractionAccessState | { reason: 'unsaved' } {
      const saved = settings.setChoice(environmentPath, choice)
      if ('reason' in saved) return saved
      parts.changed()
      return state(environmentPath)
    }
  }
}

export type InteractionAccess = ReturnType<typeof interactionAccessOf>
