import { createHash } from 'node:crypto'
import type { ClaudeLogin, ClaudeIdentity } from '../../../shared/claude/login'
import type { AccountLogin } from '../../ports/agent-cli'

const hashed = (parts: readonly string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

/** Die gehashte Kontokennung: Kontowechsel erkennen, ohne die Adresse zu speichern (Verlauf und `accounts.json`). */
export const claudeAccountId = ({ orgId, email }: ClaudeIdentity): string => hashed([orgId, email.toLowerCase()])

/**
 * Die Kennung für Chats, wenn die CLI kein Konto nennt, etwa bei API-Zugang (D14): fest je Instanz und Ordner. Mit drei
 * Teilen statt zwei trifft sie nie die eines genannten Kontos.
 */
export const folderAccountId = (id: string, folder: string): string => hashed(['folder', id, folder])

/** Was das Register über eine gelesene Anmeldung wissen darf: nur die gehashte Kennung. */
export function accountLogin(login: ClaudeLogin): AccountLogin | undefined {
  if (login.state === 'invalid') return undefined
  return login.state === 'signed-in' && login.identity ? { accountId: claudeAccountId(login.identity) } : {}
}
