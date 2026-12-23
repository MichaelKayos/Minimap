/**
 * Reine Logik des Blocks „Profile“ (cli-aufrufe/30), ohne Vue: Zeilen je Eintrag (mit dem Zwilling der Unterwahl
 * `shell`), Bedienelement, Modi zur Wahl, Text eines Werts und das Wort je Profil. Liest nur, was `cliCalls.preview`
 * als `profiles` liefert (`ProfilePreview`, `shared/cli-calls/profile-preview.ts`); Zustand, Folge und Warnung rechnet
 * der Hauptprozess. Beim Bau nach `src/renderer/src/settings/`.
 */
import type { CallValue, ProfileSource } from '@src/shared/cli-calls/types'

export interface ProfileRowView {
  readonly entry: string
  readonly label?: string | undefined
  readonly shell: boolean
  readonly default: CallValue | ProfileSource
  readonly value: CallValue | ProfileSource
  readonly state: 'default' | 'changed' | 'locked'
  readonly loosens?: 'mode' | 'tools' | 'asks' | 'folder' | 'other' | undefined
}

export interface ProfileView {
  readonly profile: 'read-only' | 'approval' | 'workspace' | 'full'
  readonly warns: boolean
  readonly locked: boolean
  readonly rows: readonly ProfileRowView[]
}

/** Ein Eintrag des Profils: die Zeile ohne `shell` und, wenn es sie gibt, ihr Zwilling mit `shell`. */
export interface EntryLine {
  readonly row: ProfileRowView
  readonly shell?: ProfileRowView | undefined
}

/** Die Zeilen je Eintrag in der Folge der Abbildung; eine Zeile nur mit `shell` steht für sich. */
export function entryLines(profile: ProfileView): EntryLine[] {
  const base = profile.rows.filter((row) => !row.shell)
  const twins = profile.rows.filter((row) => row.shell)
  return [
    ...base.map((row) => ({ row, shell: twins.find((twin) => twin.entry === row.entry) })),
    ...twins.filter((twin) => !base.some((row) => row.entry === twin.entry)).map((row) => ({ row }))
  ]
}

const isSource = (value: CallValue | ProfileSource): value is ProfileSource =>
  typeof value === 'object' && 'source' in value

export type ProfileEditor = 'switch' | 'mode' | 'text' | 'rules'

/** Schalter bleibt Schalter, Modus ist eine Wahl, Nutzerregeln ein Text (JSON), sonst ein Textfeld. */
export function profileEditor(row: ProfileRowView): ProfileEditor {
  if (isSource(row.default)) return 'rules'
  if (row.default === 'present' || row.default === 'absent') return 'switch'
  if (row.entry === 'permission-mode' || row.entry === 'mode') return 'mode'
  return 'text'
}

/**
 * Die Modi, auf die eine Abbildung zeigen kann, je Weg (Q16): `claude --bg` kennt `manual` statt `default`, `agy`
 * hat eigene Namen. Der gespeicherte Wert steht immer mit in der Liste.
 */
export function modesOf(pathId: string, current: string): string[] {
  const modes = pathId.startsWith('antigravity.')
    ? ['plan', 'accept-edits', 'auto']
    : pathId === 'claude.terminal' || pathId === 'claude.background'
      ? ['plan', 'manual', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions']
      : ['plan', 'default', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions']
  return modes.includes(current) ? modes : [current, ...modes]
}

/** Der Text eines Werts im Feld oder lesend; `undefined` für Schalter und Nutzerregeln (eigene Wörter). */
export function valueText(value: CallValue | ProfileSource): string | undefined {
  if (value === 'present' || value === 'absent' || isSource(value)) return undefined
  const own = value.value
  return typeof own === 'string' ? own : own.join(', ')
}

export const isUserRules = isSource

/** Das Wort je Profil: fest, geändert mit Zahl, sonst Vorgabe. */
export function profileSummary(profile: ProfileView): { state: 'fixed' | 'changed' | 'default'; count: number } {
  if (profile.locked) return { state: 'fixed', count: 0 }
  const count = new Set(profile.rows.filter((row) => row.state === 'changed').map((row) => row.entry)).size
  return { state: count ? 'changed' : 'default', count }
}
