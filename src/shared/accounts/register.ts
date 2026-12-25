/**
 * Das Kontenregister, rein (mehrere-konten/02): `userData/accounts.json` lesen und schreiben, Namen, Ordner und doppelte
 * Konten. Form: `accounts`, eine Liste in der Reihenfolge des Eintragens, daneben `removed`: die Kennungen entfernter
 * Konten je Ordner, damit ein wieder eingetragenes seine Chats und Vorgaben behält (Q13).
 *
 * Das erste Konto steht immer vorn, auch ohne Eintrag. Sein Ordner kommt bei jedem Lesen frisch von der Plattform
 * (`claudeDir()`); der gespeicherte Pfad sagt nur, zu welchem Ordner die gespeicherte Kontokennung gehört. Zeigt
 * `CLAUDE_CONFIG_DIR` später woanders hin, gilt der neue Ordner, und die alte Kennung zählt nicht mehr.
 */
import * as v from 'valibot'
import { sameFolder, type PathPlatform } from '../path-containment'
import { asObject } from '../util/as-object'
import { orUndefined, parsedOr } from '../util/lenient'
import { accountHash, accountSchema, FIRST_ACCOUNT, type Account, type AccountView } from './account'

interface Host {
  firstFolder: string
  platform: PathPlatform
}

/** Ein Eintrag, der nicht gilt; ohne Werte, das Protokoll nennt nur Stelle und Grund. */
interface InvalidAccount {
  index?: number
  reason: 'shape' | 'id' | 'folder'
}

// Eine kaputte Kontokennung kostet nur sie selbst: Die nächste Prüfung liest sie neu.
const storedAccount = v.object({ ...accountSchema.entries, accountId: orUndefined(accountHash) })

/** Voll nach den Regeln des Systems; ein Pfad, den sie nicht lesen, ist sich selbst nicht gleich. */
export const isFullPath = (path: string, platform: PathPlatform): boolean => sameFolder(path, path, platform)

function problemOf(
  account: Account,
  known: readonly Account[],
  platform: PathPlatform
): InvalidAccount['reason'] | undefined {
  // Weitere Kennungen tragen ihren Anbieter vorn, damit keine die Instanz eines anderen Anbieters trifft.
  const own = account.id === FIRST_ACCOUNT.id || account.id.startsWith(`${account.provider}:`)
  if (!own || known.some(({ id }) => id === account.id)) return 'id'
  return isFullPath(account.folder, platform) ? undefined : 'folder'
}

function readEntry(
  stored: unknown,
  known: readonly Account[],
  platform: PathPlatform
): { account: Account } | Pick<InvalidAccount, 'reason'> {
  const parsed = v.safeParse(storedAccount, stored)
  if (!parsed.success) return { reason: 'shape' }
  const { accountId, ...rest } = parsed.output
  const account: Account = { ...rest, ...(accountId && { accountId }) }
  const reason = problemOf(account, known, platform)
  return reason ? { reason } : { account }
}

/** Das erste Konto mit dem Ordner von heute; seine Kennung gilt nur, wenn sie aus diesem Ordner stammt. */
function firstOf(stored: Account | undefined, { firstFolder, platform }: Host): Account {
  if (!stored) return { ...FIRST_ACCOUNT, folder: firstFolder }
  const { accountId, ...rest } = stored
  const kept = accountId && sameFolder(stored.folder, firstFolder, platform)
  return { ...rest, folder: firstFolder, ...(kept && { accountId }) }
}

/** Liest den Inhalt der Datei (ohne `version`); ein kaputter Eintrag fällt allein weg. */
export function readAccounts(content: unknown, host: Host): { accounts: Account[]; invalid: InvalidAccount[] } {
  const stored = asObject(content)['accounts']
  const invalid: InvalidAccount[] = []
  const read: Account[] = []
  if (Array.isArray(stored))
    for (const [index, entry] of stored.entries()) {
      const result = readEntry(entry, read, host.platform)
      if ('account' in result) read.push(result.account)
      else invalid.push({ index, reason: result.reason })
    }
  else if (stored !== undefined) invalid.push({ reason: 'shape' })
  const isFirst = ({ id }: Account) => id === FIRST_ACCOUNT.id
  return { accounts: [firstOf(read.find(isFirst), host), ...read.filter((account) => !isFirst(account))], invalid }
}

const removedAccount = v.object({
  id: accountSchema.entries.id,
  provider: accountSchema.entries.provider,
  folder: accountSchema.entries.folder
})
/** Ein entferntes Konto; über seine Anmeldung ist nichts gemerkt. */
export type RemovedAccount = v.InferOutput<typeof removedAccount>

/** Die entfernten Konten der Datei; was nicht gilt oder wieder eingetragen ist, fällt weg. */
export function removedAccounts(content: unknown, host: Host): RemovedAccount[] {
  const stored = asObject(content)['removed']
  if (!Array.isArray(stored)) return []
  const { accounts } = readAccounts(content, host)
  return stored
    .map((entry) => parsedOr(removedAccount, entry))
    .filter((entry) => entry !== undefined)
    .filter(({ id, provider }) => id.startsWith(`${provider}:`) && !accounts.some((account) => account.id === id))
}

/** Der neue Inhalt; unbekannte Schlüssel daneben bleiben, ohne `removed` auch die entfernten Konten. */
export const withAccounts = (
  content: unknown,
  accounts: readonly Account[],
  removed?: readonly RemovedAccount[]
): Record<string, unknown> => ({
  ...asObject(content),
  accounts,
  ...(removed && { removed })
})

const folded = (name: string) => name.normalize('NFC').toLocaleLowerCase()

/** Ob ein anderes Konto desselben Anbieters schon so heißt, ohne Groß und klein. */
export function nameTaken(
  accounts: readonly Pick<AccountView, 'id' | 'provider' | 'name'>[],
  wanted: Pick<AccountView, 'provider' | 'name'>,
  except?: string
) {
  return accounts.some(
    ({ id, provider, name }) => id !== except && provider === wanted.provider && folded(name) === folded(wanted.name)
  )
}

/**
 * Das früher eingetragene Konto, zu dem der Ordner dieses Kontos auch gehört (Q18): dieselbe Kontokennung oder derselbe
 * Ordner, etwa wenn `CLAUDE_CONFIG_DIR` später auf den Ordner eines weiteren Kontos zeigt. Es folgt immer aus dem
 * heutigen Stand: Fällt das frühere Konto weg, ist das spätere nicht mehr doppelt.
 */
export function duplicateOf(accounts: readonly Account[], id: string, platform: PathPlatform): Account | undefined {
  const at = accounts.findIndex((account) => account.id === id)
  const account = accounts[at]
  if (!account) return undefined
  return accounts
    .slice(0, at)
    .find(
      (earlier) =>
        earlier.provider === account.provider &&
        ((account.accountId !== undefined && earlier.accountId === account.accountId) ||
          sameFolder(earlier.folder, account.folder, platform))
    )
}
