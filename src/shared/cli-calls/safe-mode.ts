/**
 * Die Wege von Claude mit dem Eintrag `safe-mode` (cli-aufrufe/08, Q29): Chat, versiegelte Prüfung, Proben und
 * Kontingent. Ein Schalter in den Einstellungen setzt ihn auf allen zugleich (cli-aufrufe/55: ein Schreiben im
 * Hauptprozess); die Migration von `claudeSafeMode` auch.
 */
import { withEntry, type StoredPaths } from './stored'

export const CLAUDE_SAFE_MODE_PATHS: readonly string[] = [
  'claude.chat',
  'claude.sealed-review',
  'claude.probe',
  'claude.quota'
]

/** `mixed`: nur auf einem Teil der Wege an, etwa nach einer Änderung im Teil „Aufruf“. */
export const SAFE_MODE_STATES = ['on', 'off', 'mixed'] as const
export type SafeModeState = (typeof SAFE_MODE_STATES)[number]

export function safeModeState(paths: StoredPaths): SafeModeState {
  const on = CLAUDE_SAFE_MODE_PATHS.filter((id) => paths[id]?.entries?.['safe-mode'] === 'present').length
  if (on === 0) return 'off'
  return on === CLAUDE_SAFE_MODE_PATHS.length ? 'on' : 'mixed'
}

/** Die Abweichungen aller Wege mit `safe-mode` an oder zurück auf der Vorgabe; die übrigen Werte bleiben. */
export const withSafeMode = (paths: StoredPaths, on: boolean) =>
  Object.fromEntries(
    CLAUDE_SAFE_MODE_PATHS.map((id) => [id, withEntry(paths[id], 'safe-mode', on ? 'present' : undefined)])
  )
