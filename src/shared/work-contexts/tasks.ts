/**
 * Aufgaben und Kurzfortschritt eines Arbeitsstands (M15, Ticket 54; D35, D42, Spec „Aufgaben und
 * Fortschritt“). Eine Aufgabe ist ein Eintrag im Abschnitt „Offene Aufgaben“ oder „Erledigte
 * Aufgaben“. Die optionale Priorität steht vorn im versionierten Text („P1 …“), damit sie mit
 * Revision, Zusammenführung, Konflikt und Rechten des Eintrags geht; nur diese Datei liest und
 * schreibt sie.
 *
 * Da ein Eintrag seinen Abschnitt nie wechselt, ist Erledigen ein Entfernen und ein neuer Eintrag in
 * einem Vorgang. Ein Board-Ticket bleibt davon unberührt: Für verknüpfte Tickets ist das Board maßgeblich.
 */
import type { EntryChange, WorkContextEntry } from './entries'
import type { SectionKind } from './templates'

export const PRIORITIES = [0, 1, 2, 3] as const
type Priority = (typeof PRIORITIES)[number]

const OPEN: SectionKind = 'open-tasks'
const DONE: SectionKind = 'done-tasks'
const PREFIX = /^P([0-3]) /

interface Task {
  text: string
  priority?: Priority | undefined
}

/** Text und Priorität einer Aufgabe aus dem gespeicherten Text. */
export function parseTask(stored: string): Task {
  const found = PREFIX.exec(stored)
  if (!found) return { text: stored }
  return { text: stored.slice(found[0].length), priority: PRIORITIES.find((value) => value === Number(found[1])) }
}

/** Der gespeicherte Text einer Aufgabe. */
export function formatTask({ text, priority }: Task): string {
  return priority === undefined ? text : `P${priority} ${text}`
}

/** Eine neue offene Aufgabe als Änderung. */
export function addTask(task: Task, id: string = crypto.randomUUID()): EntryChange {
  return { kind: 'add', entry: { id, section: OPEN, text: formatTask({ ...task, text: task.text.trim() }) } }
}

/**
 * Erledigen oder wieder öffnen: der Eintrag entfällt, ein neuer im anderen Abschnitt entsteht. Eine
 * erledigte Aufgabe trägt keine Priorität mehr; Prioritäten gehören zu offenen Aufgaben.
 */
export function toggleTask(entry: WorkContextEntry, id: string = crypto.randomUUID()): EntryChange[] {
  const section = entry.section === OPEN ? DONE : OPEN
  const text = parseTask(entry.text).text
  return [
    { kind: 'remove', id: entry.id },
    { kind: 'add', entry: { id, section, text } }
  ]
}

/**
 * Der Kurzfortschritt aus bestätigten Einträgen: erledigte und offene Aufgaben, Blocker und
 * Testergebnisse. Nie aus einem Entwurf; leere Einträge zählen nicht. Ausgeblendete Abschnitte
 * zählen mit, Ausblenden betrifft nur die Darstellung.
 */
export function shortProgress(entries: readonly WorkContextEntry[]) {
  const count = (section: SectionKind) =>
    entries.filter((entry) => entry.section === section && entry.text.trim()).length
  return { done: count(DONE), open: count(OPEN), blockers: count('blockers'), tests: count('tests') }
}
