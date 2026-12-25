/**
 * Reine Logik des Blocks „Profile“ im Teil „Aufruf“ (cli-aufrufe/31, aus dem Clickdummy 30), ohne Vue: Zeilen je
 * Eintrag (die Zeile der Unterwahl `shell` fest als Zwilling, einstellbar für sich, Q42), Bedienelement, Modi zur Wahl, Text eines Werts, Zustand je Zeile
 * und das Wort je Profil. Liest nur, was `cliCalls.preview` als `profiles` liefert (wie `ProfilePreview`,
 * `shared/cli-calls/profile-preview.ts`); Zustand, Folge und Warnung rechnet der Hauptprozess.
 */
import { cliCallPath } from '../../../shared/cli-calls/catalog'
import { CLI_PROVIDERS, type ModeProvider } from '../../../shared/cli-calls/providers'
import type { ProfileConsequence } from '../../../shared/cli-calls/profile-loosening'
import type { CallValue, ProfileId, ProfileSource } from '../../../shared/cli-calls/types'
import { namedMode } from '../sessions/new-session-options'

type Value = CallValue | ProfileSource

/** Eine Zeile der Abbildung, wie der Vertrag sie liefert (`label` als Text). */
export interface ProfileRowView {
  readonly entry: string
  readonly label?: string | undefined
  readonly shell: boolean
  readonly default: Value
  readonly value: Value
  readonly state: 'default' | 'changed' | 'locked'
  readonly loosens?: ProfileConsequence | undefined
}

export interface ProfileView {
  readonly profile: ProfileId
  readonly warns: boolean
  readonly locked: boolean
  /** Der Weg, aus dessen Profil die Werte kommen (Q44). */
  readonly from?: string | undefined
  readonly rows: readonly ProfileRowView[]
}

/**
 * Eine Zeile des Blocks. `shell`: die feste Zeile mit Shell, lesend darunter. `twin`: zur einstellbaren Zeile mit
 * Shell die ohne; ihre Vorgabe gibt die Form, wo die Zeile mit Shell ohne Wert ist (Q42).
 */
export interface EntryLine {
  readonly row: ProfileRowView
  readonly shell?: ProfileRowView | undefined
  readonly twin?: ProfileRowView | undefined
}

/** Je Eintrag eine Zeile in der Folge der Abbildung; eine einstellbare Zeile mit Shell steht für sich darunter. */
export function entryLines(profile: ProfileView): EntryLine[] {
  const base = profile.rows.filter((row) => !row.shell)
  const twins = profile.rows.filter((row) => row.shell)
  const withTwin = (row: ProfileRowView): EntryLine[] => {
    const shell = twins.find((twin) => twin.entry === row.entry)
    if (!shell) return [{ row }]
    return shell.state === 'locked' ? [{ row, shell }] : [{ row }, { row: shell, twin: row }]
  }
  return [
    ...base.flatMap(withTwin),
    ...twins.filter((twin) => !base.some((row) => row.entry === twin.entry)).map((row) => ({ row }))
  ]
}

export const isUserRules = (value: Value): value is ProfileSource => typeof value === 'object' && 'source' in value

type ProfileEditor = 'switch' | 'mode' | 'text' | 'rules'

/**
 * Schalter bleibt Schalter, Modus ist eine Wahl, Nutzerregeln ein Text (JSON), sonst ein Textfeld. Eine Zeile mit
 * Shell ohne Vorgabe nimmt die Form ihres Zwillings (`twin`).
 */
export function profileEditor(row: ProfileRowView, twin?: ProfileRowView): ProfileEditor {
  const form = row.default === 'absent' && twin ? twin.default : row.default
  if (isUserRules(form)) return 'rules'
  if (form === 'present' || form === 'absent') return 'switch'
  if (Object.values(CLI_PROVIDERS).some(({ modes }) => modes?.entry === row.entry)) return 'mode'
  return 'text'
}

/** Die Modi zur Wahl aus dem Feld `modes` des Wegs (Q41); ein gespeicherter Modus, den der Weg nicht nennt, vorn. */
export function modesOf(pathId: string, current: string): string[] {
  const modes = [...(cliCallPath(pathId)?.modes ?? [])]
  return modes.includes(current) ? modes : [current, ...modes]
}

/** Die Namen der Modi zur Wahl: die Modi von Claude und von `agy -i` aus dem Dialog „Neue Session“, dazu eigene. */
interface ModeWords {
  readonly permissionModes: Readonly<Record<string, { readonly name: string }>>
  readonly geminiModes: Readonly<Record<string, { readonly name: string }>>
  readonly modes: Readonly<Record<string, string>>
}

/** Unter welchem Namen die Modi eines Anbieters im Katalog der Texte stehen; ein neuer mit Modi fehlt hier beim Übersetzen. */
const MODE_NAMES: Readonly<Record<ModeProvider, Exclude<keyof ModeWords, 'modes'>>> = {
  claude: 'permissionModes',
  antigravity: 'geminiModes'
}

/** Der Name eines Modus in der Wahl (Q41): aus den Modi des Anbieters, dem der Weg gehört, sonst eigene, sonst das Wort. */
export function modeName(words: ModeWords, pathId: string, id: string): string {
  const provider = cliCallPath(pathId)?.provider
  const names = provider && Object.hasOwn(MODE_NAMES, provider) ? words[MODE_NAMES[provider as ModeProvider]] : {}
  return namedMode(names, id) ?? (Object.hasOwn(words.modes, id) ? words.modes[id] : undefined) ?? id
}

/** Der Text eines Werts im Feld oder lesend; `undefined` für Schalter und Nutzerregeln (eigene Wörter). */
export function valueText(value: Value): string | undefined {
  if (value === 'present' || value === 'absent' || isUserRules(value)) return undefined
  const own = value.value
  return typeof own === 'string' ? own : own.join(', ')
}

/** Der Zustand einer Zeile als Wort des Katalogs (`cliCalls.view.states`). */
export function rowState(row: ProfileRowView): 'default' | 'changed' | 'removed' | 'fixed' {
  if (row.state === 'locked') return 'fixed'
  if (row.state === 'changed') return row.value === 'absent' ? 'removed' : 'changed'
  return 'default'
}

/** Das Wort je Profil: fest, geändert mit Zahl der Einträge (ein Zwilling zählt nicht doppelt), sonst Vorgabe. */
export function profileSummary(profile: ProfileView): { state: 'fixed' | 'changed' | 'default'; count: number } {
  if (profile.locked) return { state: 'fixed', count: 0 }
  const count = new Set(profile.rows.filter((row) => row.state === 'changed').map((row) => row.entry)).size
  return { state: count ? 'changed' : 'default', count }
}

/** Feste Profile (`read-only`, Codex, `claude.background`, Ollama) beginnen zugeklappt, einstellbare offen (Q41). */
export const startsOpen = (profile: ProfileView): boolean => !profile.locked
