/**
 * Reine Logik des Teils „Aufruf“ in Einstellungen › Anbieter (cli-aufrufe/10, aus dem Clickdummy 09), ohne Vue: welche
 * Wege ein Anbieter zeigt (alle, Q19), wie ein Eintrag heißt, welchen Zustand und welches Bedienelement er hat, ob ein
 * Wert die Isolation lockert, wie die Vorschau ihre Wörter zeigt, wie die Eingabe der Zusatzargumente in Wörter
 * zerfällt und wie Zeilen der Zusatzvariablen ohne geheime Werte (Q22) zum Speichern werden.
 */
import { CLI_CALL_PATHS } from '../../../shared/cli-calls/catalog'
import type { CallEntry, CallPath, CallValue } from '../../../shared/cli-calls/types'
import type { Language } from '../../../shared/i18n'
import { templateVariables } from '../../../shared/template-variables/registry'

/** Die Anbieter mit Teil „Aufruf“ (Spec „Oberfläche“: außer Ollama); Minimaps eigene Prozesse haben keinen. */
export const CALL_PROVIDERS = ['claude', 'codex', 'antigravity'] as const
export type CallProvider = (typeof CALL_PROVIDERS)[number]

/** Alle Wege eines Anbieters in der Folge des Katalogs, auch Proben, Befehle der Sessions und Kontingent (Q19). */
export const pathsOf = (provider: CallProvider): CallPath[] =>
  CLI_CALL_PATHS.filter((path) => path.provider === provider)

/** Der Name eines Wegs im Katalog der Texte (`cliCalls.view.paths`, je Anbieter); sonst seine Kennung. */
export function pathName(
  names: Readonly<Record<CallProvider, Readonly<Record<string, string>>>>,
  path: CallPath
): string {
  if (path.provider === 'minimap') return path.id
  return names[path.provider][path.id.slice(path.provider.length + 1)] ?? path.id
}

/**
 * Hat der Weg einen einstellbaren Eintrag (Richtlinienwert oder Wert eines Profils)? Sonst zeigt „Werte“ ihn nur lesend
 * (Q19); Zusatzargumente und Zusatzvariablen nimmt jeder Weg.
 */
export const settablePath = (path: CallPath): boolean =>
  path.entries.some((entry) => entry.role === 'policy') || (path.profiles ?? []).some((row) => row.role === 'policy')

/** Wie der Eintrag in der Befehlszeile steht: Flag, `-c schlüssel`, Schlüssel in `--settings`, Variable. */
export function entryName(entry: CallEntry): string {
  if (entry.kind === 'config') return '-c ' + entry.name
  if (entry.kind === 'settings-key') return '--settings ' + entry.name
  if (entry.kind === 'argument') return entry.id
  return entry.name
}

type EntryState = 'default' | 'changed' | 'removed'

export function entryState(override: CallValue | undefined): EntryState {
  if (override === undefined) return 'default'
  return override === 'absent' ? 'removed' : 'changed'
}

/**
 * Das Bedienelement folgt der Form der Vorgabe (`valueProblem`): ein Schalter bleibt ein Schalter; `true`/`false` in
 * `--settings` oder `-c` ein Haken mit Wert; sonst ein Textfeld.
 */
type Editor = 'switch' | 'boolean' | 'text'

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
 * Zeile mit der Folge. Schlüssel ist der Name im Katalog der Texte (`cliCalls.view.consequences`).
 */
const LOOSENING = {
  'setting-sources': (value: CallValue, fallback: CallValue) => !same(value, fallback),
  'strict-mcp-config': (value: CallValue) => value === 'absent',
  'disable-all-hooks': (value: CallValue) =>
    value === 'absent' || (typeof value === 'object' && value.value === 'false'),
  'windows-sandbox': (value: CallValue, fallback: CallValue) => !same(value, fallback)
} as const
type Loosening = keyof typeof LOOSENING

const isLoosening = (label: string): label is Loosening => label in LOOSENING

/** Die Folge, wenn der wirksame Wert die Isolation lockert; sonst nichts. */
export function looseningOf(entry: CallEntry, value: CallValue | undefined): Loosening | undefined {
  if (value === undefined || !isLoosening(entry.label)) return undefined
  return LOOSENING[entry.label](value, entry.default) ? entry.label : undefined
}

/** Die Zeilen der Abbildung der Profile, wie `cliCalls.preview` sie liefert. */
interface ProfileRows {
  readonly rows: readonly { readonly entry: string; readonly state: string }[]
}

/** Die Einträge, die jedes Profil des Wegs fest setzt (Q28: der Modus auf `--bg`). */
export function lockedEntries(profiles: readonly ProfileRows[]): ReadonlySet<string> {
  const rows = profiles.flatMap((profile) => profile.rows)
  const entries = new Set(rows.map((row) => row.entry))
  return new Set([...entries].filter((id) => rows.every((row) => row.entry !== id || row.state === 'locked')))
}

/** Ein nicht einstellbarer Eintrag: fest (Protokoll oder von jedem Profil fest gesetzt) oder je Aufruf. */
export function fixedState(entry: CallEntry, locked: ReadonlySet<string>): 'fixed' | 'perCall' {
  if (locked.has(entry.id)) return 'fixed'
  return entry.role === 'call' || entry.perCall ? 'perCall' : 'fixed'
}

/** Ein gekürzter geheimer Wert (`shortSecret` in `preview.ts`): nichts oder vier Zeichen, dann `…`. */
const isShortened = (word: string) => word === '…' || /^.{4}…$/.test(word)

type WordKind = 'placeholder' | 'secret' | 'plain'

/**
 * Die Teile eines Worts der Vorschau: Platzhalter (`<model>`, auch mitten in `-c name="<…>"`) und gekürzte Werte
 * stehen leiser als der übrige Text.
 */
export function wordParts(word: string): { text: string; kind: WordKind }[] {
  if (isShortened(word)) return [{ text: word, kind: 'secret' }]
  return word
    .split(/(<[a-z][a-z0-9._-]*>)/)
    .filter((text) => text !== '')
    .map((text) => ({ text, kind: /^<[a-z][a-z0-9._-]*>$/.test(text) ? 'placeholder' : 'plain' }))
}

/**
 * Ein Wort, wie die Vorschau es zeigt: wie in einer Shell, leer als `''`, mit Leerraum oder Sonderzeichen in einfachen
 * Anführungszeichen; Platzhalter und Gekürztes bleiben ohne. Die Zeile zum Kopieren schreibt `copy-line.ts` je System.
 */
export function shownWord(word: string): string {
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

/** Eine gespeicherte Zusatzvariable, wie das Fenster sie bekommt: geheime ohne Wert (Q22). */
export type ShownVariable = { name: string; value: string } | { name: string; secret: true; set: boolean }

/**
 * Eine Zeile im Formular. `keep`: der gespeicherte Name einer geheimen Variable, deren Wert bleibt, solange die Zeile
 * geheim ist und kein neuer Wert eingetippt ist; `set`: ein solcher Wert ist gespeichert.
 */
export interface VariableRow {
  name: string
  value: string
  secret: boolean
  keep?: string
  set?: boolean
}

export const rowsOf = (saved: readonly ShownVariable[]): VariableRow[] =>
  saved.map((variable) =>
    'set' in variable
      ? { name: variable.name, value: '', secret: true, keep: variable.name, set: variable.set }
      : { name: variable.name, value: variable.value, secret: false }
  )

/** Was gespeichert wird; ohne leere Zeilen. Eine geheime Zeile ohne Eingabe behält ihren Wert (`keep`). */
export type SavedVariable =
  | { name: string; value: string; secret?: true }
  | { name: string; secret: true; keep: string }

export function variablesOf(rows: readonly VariableRow[]): SavedVariable[] {
  return rows
    .filter((row) => row.name || row.value || row.keep)
    .map(({ name, value, secret, keep }) => {
      if (secret && keep && value === '') return { name, secret: true, keep }
      return secret ? { name, value, secret: true } : { name, value }
    })
}

/**
 * Wohin der Verweis einer benutzten Vorlagenvariable führt (Q23): ihr Eintrag in Vorlagen › Variablen, Anker
 * `variable-<Kennung im Verzeichnis>`. Ein Ziel, das so beginnt, öffnet dort den Reiter „Variablen“ (cli-aufrufe/38);
 * bis dahin bleibt es beim Abschnitt Vorlagen. Nur hier ändern.
 */
export const variableLink = (id: string) => ({ section: 'workflow-templates', setting: 'variable-' + id }) as const

/** Der Name einer Vorlagenvariable in der Sprache der App, wie man sie schreibt: `{{projekt}}`. */
export function variableName(id: string, language: Language): string {
  const variable = templateVariables.find((candidate) => candidate.id === id)
  return '{{' + (variable?.names[language] ?? id) + '}}'
}
