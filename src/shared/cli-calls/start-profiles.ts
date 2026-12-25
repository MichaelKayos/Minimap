/**
 * Die Profile beim Start im Terminal (cli-aufrufe/31, Q16): Der Dialog „Neue Session“ mit `claude --bg`
 * (`claude.terminal`) und der interaktive Start von `agy -i` (`antigravity.terminal`) bieten die Profile ihres Wegs
 * statt der Wörter der CLIs; die Abbildung des Wegs mit den gespeicherten Abweichungen setzt den Modus. Gemerkte
 * Wahlen mit den alten Wörtern bleiben lesbar (`profileOfMode`).
 */
import type { AgentProviderId } from '../agent-provider'
import { cliCallPath } from './catalog'
import { effectiveProfile } from './profile-overrides'
import { offeredProfiles } from './profiles'
import { CLI_PROVIDERS, type StartingSession } from './providers'
import type { PathOverrides, ProfileId } from './types'
import { textValue } from './values'

/** Der Weg des Starts im Terminal je Anbieter der Sessions und sein Eintrag des Modus, aus der Tabelle. */
const STARTS = Object.fromEntries(
  Object.values(CLI_PROVIDERS).flatMap(({ session, start, modes }) =>
    session && start && modes ? [[session, { path: start, mode: modes.entry }]] : []
  )
) as Record<StartingSession, { path: string; mode: string }> satisfies Record<AgentProviderId, unknown>

/** Der Weg des Starts im Terminal eines Anbieters. */
export const startPath = (providerId: AgentProviderId): string => STARTS[providerId].path

const rowsOf = (providerId: AgentProviderId) => cliCallPath(startPath(providerId))?.profiles ?? []

/** Die Profile, die der Start eines Anbieters anbietet, in der Folge der Abbildung. */
export const startProfiles = (providerId: AgentProviderId): ProfileId[] => offeredProfiles(rowsOf(providerId))

/** Ob ein Wert ein Profil ist, das der Start dieses Anbieters anbietet. */
export const offersStartProfile = (providerId: AgentProviderId, value: unknown): value is ProfileId =>
  startProfiles(providerId).some((profile) => profile === value)

/**
 * Das Profil zu einem alten Wort der CLI, nach der Vorgabe der Abbildung (Spec, Q16): bei Claude `plan`, `manual`,
 * `acceptEdits`, `bypassPermissions`, bei `agy` `plan`, `accept-edits`, `auto`. Claudes `auto` und `dontAsk` haben kein
 * Profil (`undefined`, also „Standard“).
 */
export function profileOfMode(providerId: AgentProviderId, mode: unknown): ProfileId | undefined {
  if (typeof mode !== 'string') return undefined
  const entry = STARTS[providerId].mode
  return rowsOf(providerId).find((row) => row.entry === entry && textValue(row.value) === mode)?.profile
}

/**
 * Der Modus, den ein Profil beim Start setzt, mit den gespeicherten Abweichungen des Wegs; `undefined` ohne Profil,
 * für ein Profil, das der Weg nicht anbietet, oder einen entfernten Modus.
 */
export function startMode(
  providerId: AgentProviderId,
  profile: ProfileId | undefined,
  overrides: Pick<PathOverrides, 'profiles'>
): string | undefined {
  if (!profile) return undefined
  return textValue(effectiveProfile(startPath(providerId), { id: profile }, overrides)?.[STARTS[providerId].mode])
}
