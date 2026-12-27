/**
 * Der Grund, warum der Dialog „Neue Session“ keine Agenten-Session starten kann, als Wort: eine Tabelle je Grund
 * statt einer Kette von Abfragen. Verweigert die Freigabe den Start, weil Git fehlt oder zu alt ist, nennt das Wort
 * die Ursache wie der Hinweis zu Git (`GitRequirement.vue`), mit der nötigen Version (ollama-integration/08).
 */
import type { Messages } from '../../../shared/i18n'
import type { GitInstallation } from '../../../shared/git/git-requirement'
import { gitMinimum } from '../../../shared/git/git-version'
import type { NativeReason } from '../../../shared/sessions/native-values'

type Words = Partial<Record<NativeReason, string>>

function sharedWords(messages: Messages): Words {
  const labels = messages.sessionDialogs.newSession.native
  const protocol = messages.providerSettings.protocol
  // Fehlt die CLI, nennt der Zustand `missing` des Dialogs den Anbieter dazu.
  const { 'not-installed': _missing, ...refusals } = messages.failures.refusals
  return {
    ...refusals,
    'missing-folder': labels.folderUnavailable,
    'permission-required': labels.notPermitted,
    unclear: messages.nativeChat.lost,
    incompatible: protocol,
    'unsupported-version': protocol,
    'invalid-result': protocol
  }
}

function claudeWords(messages: Messages): Words {
  const labels = messages.sessionDialogs.newSession.native.claude
  const login = labels.login
  return {
    'rate-limited': labels.quota,
    unsupported: labels.incompatible,
    expired: login,
    revoked: login,
    'signed-out': login,
    'wrong-account': login,
    'not-entitled': login
  }
}

function accountWords(messages: Messages): Words {
  const labels = messages.sessionDialogs.newSession.native
  return {
    'server-conflict': labels.serverConflict,
    'not-entitled': labels.noAccess,
    'rate-limited': labels.quota,
    expired: labels.expired,
    revoked: labels.revoked
  }
}

/** `git`: der Zustand der Git-Installation, wenn er bekannt ist; nur bei `permission-required` von Belang. */
export function startReasonWord(
  reason: NativeReason | undefined,
  messages: Messages,
  claude: boolean,
  git?: GitInstallation['state']
): string | undefined {
  if (!reason) return undefined
  if (reason === 'permission-required' && git && git !== 'ready')
    return messages.sessionDialogs.newSession.native.gitRequired(messages.gitActions.installation[git], gitMinimum)
  return sharedWords(messages)[reason] ?? (claude ? claudeWords(messages) : accountWords(messages))[reason]
}
