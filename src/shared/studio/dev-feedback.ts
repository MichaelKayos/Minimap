/**
 * Hinweise und neue Fassungen im Dev-Browser (agent-driven-interactions/63, E13, Q18–21, Q30, Q34): was `dev_feedback`
 * dem Agenten von einer Rückmeldung zeigt, die Seite nach dem Cursor und das Ergebnis von `dev_refresh`. Rein,
 * ohne Dateien und ohne Zeit.
 *
 * Ein Hinweis ist eine Rückmeldung des Studios, die der Nutzer ausdrücklich gesendet hat: Sie steht in einem
 * gesendeten Auftrag an genau diese Session und gilt dem Prototyp der Bindung. Ein Entwurf (eine Rückmeldung ohne
 * gesendeten Auftrag) kommt nie heraus. Die Nummer (`id`) vergibt die Bindung beim ersten Abruf, aufsteigend; mit
 * ihr bleiben Fassung, Ansicht, Anker und Breite des Hinweises fest, auch nach einer neuen Fassung. `after` ist die
 * zuletzt verarbeitete Nummer: Derselbe Abruf liefert dieselben Nummern, der Empfänger dedupliziert über Bindung und
 * Nummer.
 */
import type { HandoffRecord } from './handoff'
import type { Note, NoteEntry } from './note'

/** So viele Hinweise liefert ein Abruf höchstens. */
const FEEDBACK_PAGE = 20

/**
 * Wo der Hinweis sitzt: Elemente (Rolle, Name, Projektschlüssel), ein Bereich im Viewport oder ungeklärt (eine
 * Rückmeldung ohne Ziel und Bereich oder in einem neueren Format, das diese App nicht liest).
 */
type FeedbackAnchor =
  | { kind: 'elements'; targets: { role: string; name: string; testId?: string | undefined }[] }
  | { kind: 'area'; area: { x: number; y: number; width: number; height: number } }
  | { kind: 'unclear' }

/** Ein Hinweis, wie der Agent ihn sieht; nie Eingaben, Cookies oder Inhalte der Nutzeransicht. */
export interface DevFeedbackItem {
  id: number
  /** Die Rückmeldung (an-…). */
  note: string
  view: string
  /** Die Fassung der Nutzeransicht, in der der Nutzer markierte. */
  version: number
  route: string
  width: number
  anchor: FeedbackAnchor
  text: string
}

/** Die Seite nach `after`: höchstens 20, aufsteigend; `more`, wenn danach noch einer kommt. */
export function feedbackPage(
  items: readonly DevFeedbackItem[],
  after: number
): { feedback: DevFeedbackItem[]; more: boolean } {
  const later = items.filter(({ id }) => id > after).sort((a, b) => a.id - b.id)
  return { feedback: later.slice(0, FEEDBACK_PAGE), more: later.length > FEEDBACK_PAGE }
}

/** Die gesendeten Rückmeldungen an `session` zu `prototype`, in der Reihenfolge des Journals, jede einmal. */
export function sentNoteIds(records: readonly HandoffRecord[], session: string, prototype: string): string[] {
  const ids: string[] = []
  for (const record of records)
    if (record.state === 'sent' && record.session === session && record.prototype === prototype)
      for (const id of record.notes) if (!ids.includes(id)) ids.push(id)
  return ids
}

function anchorOf(note: Note): FeedbackAnchor {
  if (note.targets?.length)
    return {
      kind: 'elements',
      targets: note.targets.map(({ role, name, testId }) => ({ role, name, ...(testId && { testId }) }))
    }
  if (note.area) {
    const { x, y, width, height } = note.area
    return { kind: 'area', area: { x, y, width, height } }
  }
  return { kind: 'unclear' }
}

/** Der Hinweis zu einer gelesenen Rückmeldung, ohne Nummer; eine neuere Fassung der Datei bleibt ungeklärt. */
export function feedbackOf(entry: NoteEntry, view: string, version: number): Omit<DevFeedbackItem, 'id'> {
  if (entry.kind === 'newer')
    return {
      note: entry.id ?? entry.file,
      view,
      version,
      route: entry.route ?? '',
      width: 0,
      anchor: { kind: 'unclear' },
      text: entry.comment ?? ''
    }
  return {
    note: entry.id,
    view,
    version,
    route: entry.route,
    width: entry.viewport.width,
    anchor: anchorOf(entry),
    text: entry.comment
  }
}

/**
 * Was `dev_refresh` als offene Grenze nennt: Eine Dev-URL hat keinen festhaltbaren Stand (`unpinned-source`), bei
 * einer Datei hält der Stand nur die Einstiegsdatei fest, nicht Skripte und Stile daneben (`entry-file-only`); ein
 * Beleg gilt erst, wenn eine Prüfung ihn für diese Fassung erzeugt (`no-evidence-yet`).
 */
export const REFRESH_LIMITS = ['unpinned-source', 'entry-file-only', 'no-evidence-yet'] as const
export type RefreshLimit = (typeof REFRESH_LIMITS)[number]

/**
 * Warum `dev_refresh` keine neue Fassung ergab, als Prüfergebnis (kein Abweis): Die Quelle ist nicht lesbar
 * (`invalid-version`), der Prüftab lud sie nicht (`load-failed`), oder der Stand wechselte gegen die Erwartung bzw.
 * während des Ladens (`version-changed`). Die letzte gültige Fassung bleibt dann geprüft und die Nutzeransicht wie sie ist.
 */
export type RefreshFailure = 'invalid-version' | 'load-failed' | 'version-changed'

/** Warum die Übernahme nicht ging: Die geprüfte Fassung ist eine andere geworden, oder es gibt keine geprüfte. */
export const DEV_ADOPT_REASONS = ['changed', 'unknown'] as const
export type DevAdoptReason = (typeof DEV_ADOPT_REASONS)[number]
