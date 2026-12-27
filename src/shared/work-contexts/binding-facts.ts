/**
 * Sessionbindungen als Fakt (M15, Ticket 62.1; D12, Ticket 58). Quelle ist Minimaps eigener Wechsel
 * des Schreibziels (`switching`); Zeitpunkt ist der, den der Bestand nach dem Wechsel an der Zeile
 * der Session hält. Ein Fakt entsteht nur, wenn der Bestand den Wechsel belegt: das neue Ziel als
 * `target`, das bisherige als `none`. Fehlt die Zeile oder widerspricht sie, entsteht nichts. Ein
 * erneutes Binden an dasselbe Ziel ist kein Wechsel. Der Name eines anderen Stands steht nie im Fakt.
 */
import { factKey, type FactInput } from './events'
import type { SessionLink } from './session-links'

type Draft = Omit<FactInput, 'text'>
type Row = Pick<SessionLink, 'session' | 'contextId' | 'role' | 'updated'>
type Role = Row['role']

/** Die Wörter für Bindung (`target`) und Lösung (`none`), aus dem Katalog. */
type BindingWords = Record<Role, string>

/** Ein Wechsel des Schreibziels einer Session; ohne `next` gelöst, ohne `prior` neu gebunden. */
interface Switch {
  prior?: string | undefined
  next?: string | undefined
}

function bindingFact(rows: readonly Row[], session: string, contextId: string, role: Role, words: BindingWords) {
  const row = rows.find((link) => link.session === session && link.contextId === contextId)
  if (row?.role !== role) return []
  const draft: Draft = {
    key: factKey(contextId, 'session', session, role, String(row.updated)),
    kind: 'session',
    subject: `${session.slice(0, 8)} · ${words[role]}`,
    source: 'minimap',
    session,
    at: row.updated
  }
  return [{ contextId, draft }]
}

/** Die Fakten eines Wechsels: Bindung am neuen und Lösung am bisherigen Stand, je Zeitpunkt einmal. */
export function bindingFacts(
  rows: readonly Row[],
  session: string,
  { prior, next }: Switch,
  words: BindingWords
): { contextId: string; draft: Draft }[] {
  if (prior === next) return []
  return [
    ...(next ? bindingFact(rows, session, next, 'target', words) : []),
    ...(prior ? bindingFact(rows, session, prior, 'none', words) : [])
  ]
}
