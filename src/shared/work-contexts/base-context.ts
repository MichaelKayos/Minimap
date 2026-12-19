/**
 * Der Grundkontext eines Arbeitsstands (M15, Ticket 58; D07, D22, ADR 0029): was ein bestätigter
 * erster Auftrag einmalig mitnimmt. Nur Abschnitte mit gesetztem Grundkontext, die heute nicht privat
 * sind, und davon nur Ziele, Entscheidungen und Aufgaben (offene mit Priorität), dazu der
 * Kurzfortschritt aus lesbaren Abschnitten. Oberfläche (Vorschau) und Hauptprozess (Versand) bauen
 * ihn mit derselben Funktion; die Prüfsumme bindet die Bestätigung an genau diesen Inhalt, auch wenn
 * sich nur Rechte oder Struktur ändern und keine neue Revision entsteht.
 */
import type { SectionRight } from './access'
import type { WorkContextEntry } from './entries'
import type { SectionLayout } from './structure'
import { parseTask, shortProgress } from './tasks'
import type { SectionKind } from './templates'

/** Was zum Grundkontext gehören kann; andere Arten bleiben auch mit gesetztem Schalter draußen. */
export const BASE_KINDS: ReadonlySet<string> = new Set<SectionKind>(['goal', 'decisions', 'open-tasks', 'done-tasks'])

interface BaseSection {
  section: string
  kind: SectionKind
  /** Der eigene Name, sonst gilt der der Art. */
  name?: string | undefined
  entries: string[]
}

export interface BaseContext {
  sections: BaseSection[]
  progress: ReturnType<typeof shortProgress>
}

/** Die Rolle eines Abschnitts für Agenten; ohne Zeile privat (D34). Auch für Wissensquellen (63). */
export const released = (rights: readonly SectionRight[], section: string) =>
  (rights.find((right) => right.section === section)?.role ?? 'private') !== 'private'

/** Der Grundkontext aus bestätigtem Inhalt, Struktur und heutigen Rechten; nie aus einem Entwurf. */
export function baseContext(
  entries: readonly WorkContextEntry[],
  layouts: readonly SectionLayout[],
  rights: readonly SectionRight[]
): BaseContext {
  const readable = entries.filter((entry) => released(rights, entry.section) && entry.text.trim())
  const sections = layouts
    .filter((layout) => layout.base && BASE_KINDS.has(layout.kind) && released(rights, layout.section))
    .map((layout) => ({
      section: layout.section,
      kind: layout.kind as SectionKind,
      ...(layout.name === undefined ? {} : { name: layout.name }),
      entries: readable.filter((entry) => entry.section === layout.section).map((entry) => entry.text)
    }))
    .filter((section) => section.entries.length > 0)
  return { sections, progress: shortProgress(readable) }
}

/** Ein leerer Grundkontext lässt sich nicht anhängen. */
export const emptyBase = (base: BaseContext): boolean => base.sections.length === 0

/** FNV-1a über UTF-16-Einheiten, zweimal mit verschiedenem Startwert: kein Schutz, nur Gleichheit. */
function fnv(text: string, seed: number): string {
  let hash = seed
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** Die Prüfsumme eines Grundkontexts; gleich in Oberfläche und Hauptprozess. */
export function baseDigest(base: BaseContext): string {
  return textDigest(JSON.stringify(base))
}

/** Zweimal FNV über einen Text, 16 Hexziffern; auch für die Auswahl einer Wissensquelle (63). */
export function textDigest(text: string): string {
  return fnv(text, 0x811c9dc5) + fnv(text, 0x01000193)
}

/** Was der Text braucht: Namen der Arten, Wort für Priorität und Fortschritt. */
interface BaseWords {
  kinds: Record<SectionKind, string>
  priorityName: (priority: number) => string
  progress: (done: number, total: number) => string
}

/** Der Name der Datei, mit der der Grundkontext beim ersten Auftrag übergeben wird. */
export const BASE_ATTACHMENT = 'minimap-work-context.md'

/** Eine Zeile eines Eintrags: das Ziel als Absatz, offene Aufgaben mit Priorität, sonst als Punkt. */
function entryLine(kind: SectionKind, text: string, words: BaseWords): string {
  if (kind === 'goal') return text
  if (kind !== 'open-tasks') return `- ${text}`
  const task = parseTask(text)
  return `- ${task.priority === undefined ? '' : words.priorityName(task.priority) + ' '}${task.text}`
}

/** Der Grundkontext als Markdown, wie er dem Auftrag beiliegt. */
export function baseText(title: string, revision: number, base: BaseContext, words: BaseWords): string {
  const lines = [`# ${title} · V${revision}`]
  for (const section of base.sections) {
    lines.push('', `## ${section.name ?? words.kinds[section.kind]}`)
    for (const text of section.entries) lines.push(entryLine(section.kind, text, words))
  }
  const total = base.progress.done + base.progress.open
  if (total) lines.push('', words.progress(base.progress.done, total))
  return lines.join('\n') + '\n'
}
