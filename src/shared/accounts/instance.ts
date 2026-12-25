/**
 * Instanzen und ihr Anbieter (mehrere-konten/04, ADR 0037): Das erste Konto heißt wie sein Anbieter (`claude`, D3),
 * jedes weitere `claude:<uuid>`. Was am Anbieter hängt (Name, Zeichen, Dateien, Regeln), fragt hier; nur wer genau das
 * erste Konto meint, vergleicht mit `targets.background.instanceId`.
 */
import { targets, type AccountDefaults, type ProviderPreferences } from '../provider-settings'
import type { ProjectStop } from '../cli-calls/types'
import type { InstanceId } from '../sessions/provider-target'
import type { FoundChoice } from './project-choice'

const CLAUDE: string = targets.background.instanceId
const FURTHER = `${CLAUDE}:`

/** Ob die Instanz ein weiteres Konto ist, also nicht das erste und kein anderer Anbieter. */
export const isFurtherAccount = (id: string): boolean => id.startsWith(FURTHER)

/** Der Anbieter einer Instanz: für jedes Konto von Claude `claude`, sonst die Kennung selbst. */
export const providerOfInstance = (id: string): string => (isFurtherAccount(id) ? CLAUDE : id)

/** Ob die Instanz ein Konto von Claude ist, das erste oder ein weiteres. */
export const isClaudeInstance = (id: string | undefined): boolean =>
  id !== undefined && providerOfInstance(id) === CLAUDE

/**
 * Das Standardkonto eines Ordners (Q3): seins, in einem Worktree sonst das des Hauptprojekts (D23), sonst das für alle
 * Ordner, sonst das erste; auch ein entferntes.
 */
export const defaultAccountOf = ({
  account,
  folderAccount,
  inheritedAccount
}: AccountDefaults & Pick<ProviderPreferences, 'inheritedAccount'>): InstanceId =>
  folderAccount ?? inheritedAccount ?? account ?? targets.background.instanceId

/** Ob die Instanz ein Konto der Kontenliste ist: eins von Claude oder das eine von Codex. */
const isListedAccount = (id: string): boolean => isClaudeInstance(id) || id === targets.direct.instanceId

/** Ob die Auswahl eines Projekts das Konto zulässt (D19). Ohne Auswahl gilt jedes; Anbieter ohne Konto immer. */
export const choiceAllows = (choice: AccountDefaults['folderAccounts'], id: string): boolean =>
  !choice || !isListedAccount(id) || choice.some((chosen) => chosen === id)

/** Warum das Konto nach dieser Auswahl nicht gilt, sonst nichts. */
export function choiceStop(choice: FoundChoice, id: string): ProjectStop | undefined {
  if (choice === 'unknown') return isListedAccount(id) ? 'project-unknown' : undefined
  return choiceAllows(choice, id) ? undefined : 'account-off'
}

/** Ob das Konto in der offenen Umgebung an ist: nach ihrer Auswahl und nach der eines Ordners darüber. */
export const accountAllowed = (
  settings: Pick<ProviderPreferences, 'folderAccounts' | 'inheritedAccounts'> | undefined,
  id: string
): boolean => choiceAllows(settings?.folderAccounts, id) && choiceAllows(settings?.inheritedAccounts, id)

/** Warum das Konto in der offenen Umgebung aus ist, sonst nichts. */
export const accountStopOf = (
  settings: Pick<ProviderPreferences, 'folderAccounts' | 'inheritedAccounts' | 'projectUnknown'> | undefined,
  id: string
): ProjectStop | undefined =>
  accountAllowed(settings, id) ? undefined : settings?.projectUnknown ? 'project-unknown' : 'account-off'
