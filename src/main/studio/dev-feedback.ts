/**
 * `dev_feedback` im Hauptprozess (agent-driven-interactions/63, Werkzeugmatrix in dev-browser.md): die Hinweise, die
 * der Nutzer an die Session dieser Bindung gesendet hat, nach dem Cursor der Bindung. Gesendet heißt: in einem
 * Auftrag mit dem Zustand „Gesendet“ an genau diese Session für genau diesen Prototyp (Zustelljournal,
 * design-studio/17). Ein Entwurf, ein wartender oder zurückgehaltener Auftrag und jede andere Session bleiben außen vor.
 *
 * Die Nummer vergibt die Bindung beim ersten Abruf, in der Reihenfolge des Journals; der Hinweis steht dann fest
 * (Fassung, Ansicht, Anker, Breite, Text), auch wenn die Rückmeldung oder die Fassung später wechselt. Ein erneuter
 * Abruf derselben Seite liefert dieselben Nummern; der Abruf ändert nichts an Datei, Auftrag oder Freigabe. Sperrt der
 * Nutzer die Datei einer Rückmeldung, fehlt ihr Hinweis ab dem nächsten Abruf, seine Nummer behält er (agenten-zugriff/78).
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { feedbackOf, feedbackPage, sentNoteIds, type DevFeedbackItem } from '../../shared/studio/dev-feedback'
import type { NoteEntry } from '../../shared/studio/note'
import type { DevVersions } from './dev-versions'
import { versionKey } from './dev-versions'
import type { HandoffJournal } from '../ports/studio-profile'

interface DevFeedbackParts {
  journal: Pick<HandoffJournal, 'of'>
  /** Die Rückmeldungen im Ordner des Fensters. */
  notes(environment: AbsolutePath): Promise<readonly NoteEntry[]>
  /** Darf die Session den Inhalt dieser Rückmeldung nicht mehr sehen? Eine gelöschte ist nicht gesperrt. */
  isShut(environment: AbsolutePath, id: string): Promise<boolean>
  versions: Pick<DevVersions, 'shownAt'>
}

interface Numbered {
  last: number
  items: Map<string, DevFeedbackItem>
}

const createdOf = (entry: NoteEntry): number => Date.parse(entry.createdAt ?? '') || 0

export function createDevFeedback(parts: DevFeedbackParts) {
  /** Die vergebenen Nummern je Bindung. */
  const byBinding = new Map<string, Numbered>()

  return {
    /** Die Seite nach `after` für die Bindung (Grant, Prototyp, Ansicht). */
    async page(
      grant: { id: string; environment: AbsolutePath; session: SessionId },
      binding: { prototypeId: string; view: string },
      after: number
    ): Promise<{ feedback: DevFeedbackItem[]; more: boolean }> {
      const key = versionKey(grant.id, binding.prototypeId)
      const sent = sentNoteIds(parts.journal.of(grant.environment), grant.session, binding.prototypeId)
      const notes = sent.length ? await parts.notes(grant.environment) : []
      const numbered = byBinding.get(key) ?? { last: 0, items: new Map<string, DevFeedbackItem>() }
      byBinding.set(key, numbered)
      for (const id of sent) {
        if (numbered.items.has(id)) continue
        const entry = notes.find((note) => note.id === id && note.prototype === binding.prototypeId)
        if (!entry) continue
        const version = parts.versions.shownAt(key, createdOf(entry))
        numbered.items.set(id, { id: ++numbered.last, ...feedbackOf(entry, binding.view, version) })
      }
      const items = await Promise.all(
        Array.from(numbered.items, async ([id, item]) => ((await parts.isShut(grant.environment, id)) ? [] : [item]))
      )
      return feedbackPage(items.flat(), after)
    },
    /** Die Bindung endet: ihre Nummern mit ihr. */
    drop(grantId: string, prototypeId: string): void {
      byBinding.delete(versionKey(grantId, prototypeId))
    }
  }
}

export type DevFeedback = ReturnType<typeof createDevFeedback>
