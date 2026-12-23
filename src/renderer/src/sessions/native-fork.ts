import { MAX_PROMPT } from '../../../shared/contract/values'
import type { Messages } from '../../../shared/i18n'
import type { NativeRow } from './native-timeline'

/**
 * Der Entwurf einer Abzweigung (infrastructure/24): das Gespräch bis zur Frage `commandId`, jede frühere
 * Nachricht mit ihrem Absender davor, die Frage selbst ohne. Spätere Antworten fehlen; ohne die
 * Frage im Verlauf bleibt der Entwurf leer.
 */
export function forkSeed(
  rows: readonly NativeRow[],
  commandId: string,
  labels: { user: string; agent: string }
): string {
  const parts: string[] = []
  for (const row of rows) {
    // Die Überlegung des Modells bleibt im Verlauf und geht in keine Abzweigung mit (native-agent-sessions/56).
    if (row.kind === 'event' || row.kind === 'reasoning') continue
    // Ein Inhaltsblock geht mit seiner Textalternative mit, nie mit Rohdaten.
    const body = row.kind === 'block' ? row.block.alt : row.text
    if (row.id === 'u' + commandId) return [...parts, body].join('\n\n')
    const author = row.kind === 'user' ? labels.user : labels.agent
    if (body) parts.push(author + '\n' + body)
  }
  return ''
}

/** Zu lang für einen Prompt. */
export const forkTooLong = (text: string): boolean => text.length > MAX_PROMPT

/**
 * „Abzweigen“ geht nicht, solange eine Antwort aussteht oder die Session weitergelaufen ist
 * (`stale`); mit neuer Session nicht ohne Text oder mit zu langem, ohne sie nicht ohne gewählte Datei.
 */
export function forkDisabled(state: {
  busy: boolean
  stale: boolean
  /** Eine neue Session anlegen, nicht nur Dateien zurücksetzen. */
  branch: boolean
  text: string
  selected: number
}): boolean {
  if (state.busy || state.stale) return true
  return state.branch ? forkTooLong(state.text) || !state.text.trim() : !state.selected
}

/** Das Wort auf dem Knopf: nur zurücksetzen, nur abzweigen oder beides. */
export function forkAction(
  branch: boolean,
  selected: number,
  words: Pick<Messages['nativeFork'], 'confirm' | 'both' | 'start'>
): string {
  if (!branch) return words.confirm
  return selected ? words.both : words.start
}

/** Der Name der neuen Session: Vorsilbe und Titel, höchstens 1000 Zeichen. */
export function forkName(prefix: string, title: string): string {
  return (prefix + ' · ' + title).slice(0, 1000)
}

/** Die gewählten Dateien, die noch zurückzusetzen sind, in der Reihenfolge der Liste. */
export function pendingRestores<File extends { version: string }>(
  files: readonly File[],
  selected: readonly string[],
  restored: readonly string[]
): File[] {
  return files.filter(({ version }) => selected.includes(version) && !restored.includes(version))
}
