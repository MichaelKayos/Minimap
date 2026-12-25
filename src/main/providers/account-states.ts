/**
 * Der Zustand jedes Kontos (mehrere-konten/06, Entwurf „Kontozustände“): angemeldet, abgemeldet, am Limit oder nicht
 * erreichbar. Gelesen wird nur auf Anfrage (`check`), etwa solange die Einstellungen offen sind oder nach einer
 * Anmeldung, ein Konto nach dem anderen. Das Limit kommt aus dem zuletzt gelesenen Kontingent und fragt nichts ab. Was
 * niemand gelesen hat, hat keinen Zustand; „gleiches Konto wie …“ weiß das Register selbst.
 */
import type { AccountState } from '../../shared/accounts/account'
import type { AccountLimit, ProviderQuota } from '../../shared/provider-quota'
import { instanceId } from '../../shared/sessions/provider-target'
import { parsedOr } from '../../shared/util/lenient'
import { createSerially } from '../../shared/util/serially'
import type { AccountFolders } from '../ports/account-folders'
import { isReachable } from './accounts'

type Known = 'signed-in' | 'signed-out' | 'unreachable'

interface StateParts {
  ids(): string[]
  /** Ohne `folder` prüft die CLI ihren Ordner selbst (Codex, mehrere-konten/11). */
  accessOf(id: string): { folder?: string } | undefined
  folders: Pick<AccountFolders, 'kind'>
  /** `undefined`: Die CLI antwortete nicht lesbar. */
  signIn(id: string): Promise<Known | undefined>
  limitOf(id: ProviderQuota['instanceId']): AccountLimit | undefined
  /** Nach jedem gelesenen Konto. */
  changed(): void
}

export function createAccountStates({ ids, accessOf, folders, signIn, limitOf, changed }: StateParts) {
  const known = new Map<string, Known>()
  const waiting = new Map<string, Promise<void>>()
  const serially = createSerially()

  async function read(id: string): Promise<Known | undefined> {
    const access = accessOf(id)
    if (!access) return undefined
    if (access.folder !== undefined && !(await isReachable(id, folders.kind(access.folder)))) return 'unreachable'
    return signIn(id).catch(() => undefined)
  }
  async function checkNow(id: string): Promise<void> {
    waiting.delete(id)
    const state = await read(id)
    // Während des Lesens kann das Konto entfernt worden sein.
    if (state && accessOf(id)) known.set(id, state)
    else known.delete(id)
    changed()
  }
  /** Eine Prüfung, die noch ansteht, gilt auch für den nächsten, der fragt. */
  function checkOne(id: string): Promise<void> {
    const pending = waiting.get(id) ?? serially('check', () => checkNow(id))
    waiting.set(id, pending)
    return pending
  }

  return {
    of(id: string): AccountState | undefined {
      const state = known.get(id)
      if (state && state !== 'signed-in') return { kind: state }
      const instance = parsedOr(instanceId, id)
      const limit = instance && limitOf(instance)
      if (limit) return { kind: 'limited', ...limit }
      return state && { kind: state }
    },
    async check(id?: string): Promise<void> {
      await Promise.all((id === undefined ? ids() : [id]).map(checkOne))
    }
  }
}
