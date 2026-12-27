import { mkdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import type { AccountFolders } from '../../ports/account-folders'
import { resolvedThroughLinks } from './real-folder'

const isMissing = (error: unknown) =>
  error instanceof Error && 'code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')

type Kind = Awaited<ReturnType<AccountFolders['kind']>>

async function kindOf(path: string): Promise<Kind> {
  try {
    return (await stat(path)).isDirectory() ? 'folder' : 'other'
  } catch (error) {
    return isMissing(error) ? 'missing' : 'failed'
  }
}
/** Noch offene Fragen je Pfad: Ein Ordner, der nie antwortet, bindet so nur einen Zugriff. */
const asking = new Map<string, Promise<Kind>>()

export const nodeAccountFolders: AccountFolders = {
  home: () => homedir(),
  real: resolvedThroughLinks,
  kind(path) {
    const asked = asking.get(path) ?? kindOf(path).finally(() => asking.delete(path))
    asking.set(path, asked)
    return asked
  },
  async create(path) {
    try {
      // Die CLI legt hier später ihre Anmeldung ab: nur für den Nutzer selbst (unter Windows ohne Wirkung).
      await mkdir(path, { mode: 0o700 })
      return { created: true }
    } catch {
      return { reason: 'failed' }
    }
  }
}
