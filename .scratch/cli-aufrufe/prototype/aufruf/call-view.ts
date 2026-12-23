/**
 * Reine Logik des Teils „Aufruf“ (cli-aufrufe/09), ohne Vue: welche Wege ein Anbieter zeigt, wie ein Eintrag heißt,
 * welchen Zustand und welches Bedienelement er hat, ob ein Wert die Isolation lockert, und wie die Vorschau ihre
 * Wörter zeigt und die Eingabe der Zusatzargumente in Wörter trennt. Beim Bau nach `src/renderer/src/settings/`.
 */
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import type { CallEntry, CallPath, CallValue } from '@src/shared/cli-calls/types'

/** Die Anbieter mit Teil „Aufruf“ (Spec „Oberfläche“: außer Ollama); Minimaps eigene Prozesse haben keinen. */
export const CALL_PROVIDERS = ['claude', 'codex', 'antigravity'] as const
export type CallProvider = (typeof CALL_PROVIDERS)[number]

/** Die Wege eines Anbieters in der Folge des Katalogs. */
export const pathsOf = (provider: CallProvider): CallPath[] =>
  CLI_CALL_PATHS.filter((path) => path.provider === provider)

/** Wie der Eintrag in der Befehlszeile steht: Flag, `-c schlüssel`, Schlüssel in `--settings`, Variable. */
export function entryName(entry: CallEntry): string {
  if (entry.kind === 'config') return '-c ' + entry.name
  if (entry.kind === 'settings-key') return '--settings ' + entry.name
  if (entry.kind === 'argument') return entry.id
  return entry.name
}

export type EntryState = 'default' | 'changed' | 'removed'

export function entryState(override: CallValue | undefined): EntryState {
  if (override === undefined) return 'default'
  return override === 'absent' ? 'removed' : 'changed'
}

/**
 * Das Bedienelement folgt der Form der Vorgabe (`valueProblem`): ein Schalter bleibt ein Schalter; `true`/`false` in
 * `--settings` oder `-c` ein Haken mit Wert; sonst ein Textfeld.
 */
export type Editor = 'switch' | 'boolean' | 'text'

export function editorOf(entry: CallEntry): Editor {
  if (entry.default === 'present' || entry.default === 'absent') return 'switch'
  const json = entry.kind === 'settings-key' || entry.kind === 'config'
  if (json && (entry.default.value === 'true' || entry.default.value === 'false')) return 'boolean'
  return 'text'
}

/** Der Text eines Werts im Textfeld; eine Liste als Wörter. */
export const textOf = (value: CallValue): string =>
  typeof value === 'object' ? [value.value].flat().join(typeof value.value === 'string' ? '' : ' ') : ''

const same = (a: CallValue, b: CallValue) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Die Einträge, deren Änderung die Isolation lockert (Spec „Sicherheit“), mit der Bedingung; nur dort steht die eine
 * Zeile mit der Folge. Schlüssel ist der Name im Katalog der Texte.
 */
const LOOSENING: Record<string, (value: CallValue, fallback: CallValue) => boolean> = {
  'setting-sources': (value, fallback) => !same(value, fallback),
  'strict-mcp-config': (value) => value === 'absent',
  'disable-all-hooks': (value) => value === 'absent' || (typeof value === 'object' && value.value === 'false'),
  'windows-sandbox': (value, fallback) => !same(value, fallback)
}

/** Die Folge, wenn der wirksame Wert die Isolation lockert; sonst nichts. */
export function looseningOf(entry: CallEntry, value: CallValue | undefined): string | undefined {
  const rule = LOOSENING[entry.label]
  return value !== undefined && rule?.(value, entry.default) ? entry.label : undefined
}

/** Ein gekürzter geheimer Wert (`shortSecret` in `preview.ts`): nichts oder vier Zeichen, dann `…`. */
const isShortened = (word: string) => word === '…' || /^.{4}…$/.test(word)

/**
 * Die Teile eines Worts der Vorschau: Platzhalter (`<model>`, auch mitten in `-c name="<…>"`) und gekürzte Werte
 * stehen leiser als der übrige Text.
 */
export function wordParts(word: string): { text: string; kind: 'placeholder' | 'secret' | 'plain' }[] {
  if (isShortened(word)) return [{ text: word, kind: 'secret' }]
  return word
    .split(/(<[a-z][a-z0-9._-]*>)/)
    .filter((text) => text !== '')
    .map((text) => ({ text, kind: /^<[a-z][a-z0-9._-]*>$/.test(text) ? 'placeholder' : 'plain' }))
}

/** Ein Wort für die Zeile zum Kopieren: leer als `''`, mit Leerraum oder Sonderzeichen in einfachen Anführungszeichen. */
export function shellWord(word: string): string {
  if (word === '') return "''"
  if (/^[\w@%+=:,./<>…-]+$/.test(word)) return word
  return "'" + word.replaceAll("'", "'\\''") + "'"
}

/** Trennt die Eingabe der Zusatzargumente in Wörter; Anführungszeichen halten Leerraum zusammen. */
export function splitWords(text: string): string[] {
  const words: string[] = []
  for (const match of text.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) words.push(match[1] ?? match[2] ?? match[3] ?? '')
  return words
}

/** Die Wörter zurück in die Eingabe, so dass `splitWords` sie wieder ergibt. */
export const joinWords = (words: readonly string[]): string =>
  words.map((word) => (word === '' || /\s/.test(word) ? `"${word}"` : word)).join(' ')
