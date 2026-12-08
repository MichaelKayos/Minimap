/**
 * Die Leseansicht einer Session: wer übernehmen kann, wo gescrollt wird und was
 * von den dargestellten Nachrichten gilt. Reine Entscheidungen ohne Oberfläche.
 */
import type { Language } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'

/** Übernehmen geht nur aus einem Terminal ohne Host-App: Dort lässt sich `/bg` tippen. */
export const canTakeOver = (session: Pick<Session, 'location' | 'hostApp'> | undefined): boolean =>
  session?.location === 'terminal' && !session.hostApp

/** Wer unten liest, folgt dem Ende. */
export const isAtEnd = (el: { scrollHeight: number; scrollTop: number; clientHeight: number }): boolean =>
  el.scrollHeight - el.scrollTop - el.clientHeight < 40

/**
 * Die erste Zeile, die oben im Bild steht. Ein schmaler Rest der vorigen
 * Nachricht oberhalb der Lesezeile soll nicht die Position bestimmen, wenn sich
 * gerade diese Nachricht noch umformt.
 */
export function topLineIndex(bottoms: number[], top: number): number | undefined {
  const index = bottoms.findIndex((bottom) => bottom > top + 16)
  return index < 0 ? undefined : index
}

/** Was von den dargestellten Nachrichten gilt, nachdem ein Auftrag fertig ist. */
export interface RenderedMessages {
  /** Je Text das HTML oder `null`, wenn es nicht ging. */
  rendered: Map<string, string | null>
  /** Die Texte, die in der aktuellen Sprache dargestellt sind oder dabei scheiterten. */
  current: Set<string>
}

/**
 * Nimmt das Ergebnis eines Auftrags auf. Nur was die Session noch zeigt, bleibt:
 * Sonst wüchse die Ablage mit jedem Wechsel. Ein Auftrag von vor dem Umschalten
 * der Sprache ist besser als Klartext, aber nicht fertig.
 */
export function mergeRendered(input: {
  before: RenderedMessages
  shown: ReadonlySet<string>
  texts: string[]
  htmls: (string | undefined)[] | undefined
  jobLanguage: Language
  language: Language
}): RenderedMessages {
  const { shown } = input
  const rendered = new Map([...input.before.rendered].filter(([text]) => shown.has(text)))
  const current = new Set([...input.before.current].filter((text) => shown.has(text)))
  const upToDate = input.jobLanguage === input.language
  input.texts.forEach((text, index) => {
    const html = input.htmls?.[index] ?? null
    if (upToDate || html !== null || !rendered.has(text)) rendered.set(text, html)
    if (upToDate) current.add(text)
  })
  return { rendered, current }
}
