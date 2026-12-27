/**
 * Freigaben der Live-Übertragung (agent-driven-interactions/18, Q25, sicherheit.md „Live-Modus“): je Frage die Felder,
 * die der Nutzer für genau eine Fassung freigab, nur im Speicher wie die Dateifreigaben (Ticket 10). Ein Neustart, ein
 * Widerruf, eine neue Fassung und das Ende der offenen Frage beenden sie.
 *
 * Gelesen wird nur aus dem lokalen Entwurf (`LocalDraft`: Option und Werte je Blatt), nie aus der gemerkten Ansicht:
 * Quizversuch, Auswertung, Berichtsauswahl und Gast-Checkpoint kommen so nie hinaus (Ticket 29). Vor dem Lesen gilt
 * jede Freigabe nur, soweit `liveFieldsOf` das Feld für die Frage jetzt noch zulässt.
 */
import { frameItemOf, type LocalDraft } from '../../shared/interactions/frame'
import type { InteractionId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import { liveFieldsOf, liveValuesOf, type LiveState } from '../../shared/interactions/live-fields'
import type { Disposable } from '../ports/disposable'

interface Grant {
  version: number
  fields: readonly string[]
}

export function createLiveGrants() {
  const grants = new Map<InteractionId, Grant>()
  /** Der lokale Entwurf einer Frage; ihn liefert der Rahmen, sobald er steht. */
  let draftOf: ((interaction: Interaction) => LocalDraft | undefined) | undefined

  /** Die freigegebenen Felder der gezeigten Fassung, soweit die Frage sie noch zulässt; sonst endet die Freigabe. */
  function fieldsOf(interaction: Interaction): string[] | undefined {
    const grant = grants.get(interaction.id)
    if (!grant) return undefined
    const item = frameItemOf(interaction)
    const allowed = item ? liveFieldsOf(item) : []
    const fields = grant.fields.filter((field) => allowed.includes(field))
    if (grant.version === interaction.version && fields.length > 0) return fields
    grants.delete(interaction.id)
    return undefined
  }

  return {
    /** Der Rahmen meldet, woher der lokale Entwurf kommt (`frame.ts`). */
    attach(read: (interaction: Interaction) => LocalDraft | undefined): Disposable {
      draftOf = read
      return { dispose: () => void (draftOf === read && (draftOf = undefined)) }
    },
    /** Setzt die Felder der gezeigten Fassung; eine leere Liste beendet die Übertragung sofort. */
    release(interaction: Interaction, fields: readonly string[]): void {
      if (fields.length === 0) grants.delete(interaction.id)
      else grants.set(interaction.id, { version: interaction.version, fields: [...new Set(fields)] })
    },
    fieldsOf,
    /** Was get_state unter `live` zeigt; ohne gültige Freigabe `undefined`. */
    stateOf(interaction: Interaction): LiveState | undefined {
      const fields = fieldsOf(interaction)
      const question = frameItemOf(interaction)?.question
      if (!fields || !question) return undefined
      return liveValuesOf(fields, draftOf?.(interaction), question.id, interaction.version)
    },
    /** Eine Frage änderte sich: Eine Freigabe einer anderen Fassung oder einer erledigten Frage endet. */
    settle(interaction: Interaction): void {
      fieldsOf(interaction)
    }
  }
}

export type LiveGrants = ReturnType<typeof createLiveGrants>
