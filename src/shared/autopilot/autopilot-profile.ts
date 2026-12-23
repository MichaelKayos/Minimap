/**
 * Das Profil des Autopiloten (cli-aufrufe/31, Q45): Er startet mit einem Profil seines Wegs `claude.autopilot` statt
 * mit einem Wort der CLI. Die eigene Abbildung (`CLAUDE_AUTOPILOT_PROFILES`) setzt für die Vorgabe `workspace` den
 * Modus `auto`, wie vorher ab Werk; `full` gibt es nicht (always-on-agents Q15). Gespeicherte Wörter lesen sich als
 * Profil (`autopilotProfileOfMode`). Reine Funktionen.
 */
import { offeredProfiles, CLAUDE_AUTOPILOT_PROFILES } from '../cli-calls/profiles'
import type { ProfileId } from '../cli-calls/types'

/** Der Weg des Starts ohne Klick mit Claude. */
export const AUTOPILOT_PATH = 'claude.autopilot'

/** Die Profile des Autopiloten: nie `full`. */
export type AutopilotProfile = Exclude<ProfileId, 'full'>

/** Die Profile seines Wegs in der Folge der Abbildung, für Auswahl und Schemas. */
export const autopilotProfiles = offeredProfiles(CLAUDE_AUTOPILOT_PROFILES) as AutopilotProfile[]

/** Ab Werk: `workspace`, das auf seinem Weg `auto` setzt. */
export const DEFAULT_AUTOPILOT_PROFILE: AutopilotProfile = 'workspace'

const isAutopilotProfile = (value: unknown): value is AutopilotProfile =>
  autopilotProfiles.some((profile) => profile === value)

/** Das Profil, mit dem er startet: das gewählte, sonst (auch für `full` aus ungültigen Daten) die Vorgabe. */
export const autopilotProfile = (chosen: unknown): AutopilotProfile =>
  isAutopilotProfile(chosen) ? chosen : DEFAULT_AUTOPILOT_PROFILE

/**
 * Das Profil zu einem gespeicherten Wort von vorher (Q45): nach der Vorgabe der Abbildung `plan`, `manual`, `auto`;
 * `acceptEdits` wird `workspace` (dessen Modus beim Dialog), `dontAsk` wird `read-only` (nichts ohne Regel, also
 * strenger statt lockerer). Alles andere hat kein Profil.
 */
export function autopilotProfileOfMode(mode: unknown): AutopilotProfile | undefined {
  if (mode === 'acceptEdits') return 'workspace'
  if (mode === 'dontAsk') return 'read-only'
  const row = CLAUDE_AUTOPILOT_PROFILES.find(
    ({ value }) => typeof value === 'object' && 'value' in value && value.value === mode
  )
  return row && isAutopilotProfile(row.profile) ? row.profile : undefined
}

/**
 * Der Modus, den der Start ohne Klick über den wirksamen setzt (always-on-agents Q15): nie `bypassPermissions` (dann
 * `auto`), und blendet die Claude-Konfiguration `auto` aus, „Änderungen annehmen“. `undefined`: der wirksame bleibt.
 */
export function unattendedMode(effective: string | undefined, autoHidden: boolean): string | undefined {
  const mode = effective === 'bypassPermissions' ? 'auto' : effective
  const started = mode === 'auto' && autoHidden ? 'acceptEdits' : mode
  return started === effective ? undefined : started
}
