/**
 * Die Konten der Anbieter (mehrere-konten/02, ADR 0037): auflisten, eintragen, umbenennen, entfernen und die gehashte
 * Kontokennung setzen. Regeln und Form der Datei: `shared/accounts/register.ts`. In einen Konfigurationsordner schreibt
 * Minimap nichts; „Eintragen“ legt höchstens den leeren Ordner an, und das nur mit `create`.
 *
 * Jedes weitere Konto ist zugleich eine Instanz im Register der Anbieter (`app/account-instances.ts`). Den Ordner je
 * Kennung gibt `accessOf`; der Startdienst des Kontos legt ihn jedem Aufruf bei (`adapters/claude-account/`).
 */
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import {
  accountFolder,
  accountHash,
  accountName,
  FIRST_ACCOUNT,
  type Account,
  type AccountReason,
  type AccountState,
  type AccountView
} from '../../shared/accounts/account'
import { inTime } from '../../shared/accounts/folder-answer'
import { fromHome, shortFolder } from '../../shared/accounts/home'
import {
  duplicateOf,
  isFullPath,
  nameTaken,
  readAccounts,
  removedAccounts,
  withAccounts,
  type RemovedAccount
} from '../../shared/accounts/register'
import type { Refused } from '../../shared/file-problem'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { instanceId } from '../../shared/sessions/provider-target'
import { createSerially } from '../../shared/util/serially'
import { parsedOr } from '../../shared/util/lenient'
import type { AccountFolders } from '../ports/account-folders'
import type { AccountLogin, AccountPlace, Readable } from '../ports/agent-cli'
import type { StoredFile } from '../ports/call-files'
import type { AccountStop } from '../../shared/cli-calls/types'
import type { Logger } from '../ports/logger'
import { writeFailure } from '../ports/stored-content'

type Refusal = Refused<AccountReason>
/** `removed`: die entfernten Konten danach; ohne Angabe bleiben sie. */
type Edited = { accounts: Account[]; account: Account; removed?: RemovedAccount[] }
type NewAccount = Pick<Account, 'provider' | 'name' | 'folder'> & {
  /** Der Nutzer hat bestätigt, dass Minimap einen fehlenden Ordner leer anlegt. */
  create: boolean
}

interface AccountParts {
  store: StoredFile
  folders: AccountFolders
  /** Der Ordner des ersten Kontos (`claudeDir()`), bei jedem Lesen neu gefragt. */
  firstFolder(): string
  platform: PathPlatform
  /** Wie viele Sessions des Kontos laufen; `undefined`: nicht festzustellen. */
  running(id: string): Promise<number | undefined>
  /** Ob das Register der Anbieter für die Instanz ein Startziel hat. */
  hasTarget(id: string): boolean
  /** Der gelesene Zustand eines Kontos (`account-states.ts`); ein doppeltes erkennt das Register selbst. */
  stateOf?(id: string): AccountState | undefined
  /** Nach jeder gespeicherten Änderung die ganze Liste. */
  changed(accounts: AccountView[]): void
  /** Der Ordner ist anders angemeldet als zuletzt gelesen: Was von der alten Anmeldung gemerkt ist, gilt nicht mehr. */
  loginChanged?(id: string): void
  log: Pick<Logger, 'info' | 'warn'>
}

const refused = (reason: AccountReason): Refusal => ({ reason })

/**
 * Den Ordner des ersten Kontos legt die CLI bei der Anmeldung selbst an; ohne ihn ist es nur abgemeldet. Ein Ordner, der
 * nicht rechtzeitig antwortet, ist nicht erreichbar.
 */
export async function isReachable(id: string, asked: ReturnType<AccountFolders['kind']>): Promise<boolean> {
  const kind = await inTime(asked)
  return kind === 'folder' || (kind === 'missing' && id === FIRST_ACCOUNT.id)
}

export function createAccounts({
  store,
  folders,
  firstFolder,
  platform,
  running,
  hasTarget,
  stateOf,
  changed,
  loginChanged,
  log
}: AccountParts) {
  // Zwei gleichzeitige „Eintragen“ prüften sonst beide gegen den Stand davor.
  const serially = createSerially()
  let cached: { content: unknown } | undefined
  /** Womit jeder Ordner zuletzt angemeldet war, aus Starts und Kontingent; nur im Speicher. */
  const seen = new Map<string, string | undefined>()

  const host = () => ({ firstFolder: firstFolder(), platform })
  const parse = (content: unknown) => readAccounts(content, host())

  /** Der Inhalt der Datei; kaputt oder von einer neueren Fassung gilt wie leer, das Protokoll sagt es einmal. */
  function load(): unknown {
    if (cached) return cached.content
    const stored = store.read()
    if (!stored.ok && stored.reason === 'io') {
      log.warn('accounts.read', { reason: stored.reason })
      return undefined
    }
    if (!stored.ok) log.info('accounts.invalid', { reason: stored.reason })
    cached = { content: stored.ok ? stored.value : undefined }
    for (const invalid of parse(cached.content).invalid) log.info('accounts.invalid', { ...invalid })
    return cached.content
  }
  const current = () => parse(load()).accounts

  const shown = (folder: string) => shortFolder(folder, folders.home(), platform)

  function view(account: Account, accounts: readonly Account[]): AccountView {
    const { id, provider, name, folder } = account
    const same = duplicateOf(accounts, id, platform)
    const state: AccountState | undefined = same ? { kind: 'duplicate', name: same.name } : stateOf?.(id)
    return {
      id,
      provider,
      name,
      folder: shown(folder),
      first: id === FIRST_ACCOUNT.id,
      startable: !same && hasTarget(id),
      ...(state && { state })
    }
  }
  function list(): AccountView[] {
    const accounts = current()
    return accounts.map((account) => view(account, accounts))
  }

  /** Rechnet und schreibt in einem Zug auf dem Stand der Datei; ein Grund aus `edit` schreibt nichts. */
  function change(
    edit: (accounts: Account[], removed: RemovedAccount[]) => Edited | Refusal
  ): { account: AccountView } | Refusal {
    const attempt: { result: Edited | Refusal } = { result: refused('unsaved') }
    const written = store.update((content) => {
      const result = edit(parse(content).accounts, removedAccounts(content, host()))
      attempt.result = result
      return 'reason' in result ? undefined : withAccounts(content, result.accounts, result.removed)
    })
    if (writeFailure(written)) attempt.result = refused('unsaved')
    const { result } = attempt
    if ('reason' in result) {
      if (result.reason === 'unsaved') log.warn('accounts.write', { reason: result.reason })
      return result
    }
    cached = undefined
    changed(list())
    return { account: view(result.account, result.accounts) }
  }

  /** Ändert genau ein Konto an seiner Stelle. */
  function replace(id: string, edit: (account: Account, accounts: readonly Account[]) => Account | Refusal) {
    return change((accounts) => {
      const at = accounts.findIndex((account) => account.id === id)
      const account = accounts[at]
      if (!account) return refused('unknown-account')
      const next = edit(account, accounts)
      return 'reason' in next ? next : { account: next, accounts: accounts.with(at, next) }
    })
  }

  type Place = Pick<Account, 'provider' | 'folder'>
  const isPlace = (one: Place, other: Place) =>
    one.provider === other.provider && sameFolder(one.folder, other.folder, platform)

  /** Ob der Ordner, nach dem Auflösen aller Verweise, schon einem Konto desselben Anbieters gehört. */
  async function folderTaken({ provider, folder }: Pick<Account, 'provider' | 'folder'>): Promise<boolean> {
    const real = async (path: string) => (await inTime(folders.real(path))) ?? path
    const wanted = await real(folder)
    const taken = await Promise.all(
      current()
        .filter((account) => account.provider === provider)
        .map(async (account) => sameFolder(await real(account.folder), wanted, platform))
    )
    return taken.includes(true)
  }

  async function folderProblem(input: Pick<NewAccount, 'provider' | 'folder' | 'create'>) {
    if (!v.is(accountFolder, input.folder) || !isFullPath(input.folder, platform)) return 'folder-not-absolute'
    if (await folderTaken(input)) return 'duplicate-folder'
    const kind = await folders.kind(input.folder)
    if (kind === 'other') return 'not-a-folder'
    if (kind === 'failed') return 'folder-failed'
    return kind === 'missing' && !input.create ? 'folder-missing' : undefined
  }

  /** Ob sich die Datei schreiben lässt; sonst bliebe nur ein angelegter Ordner ohne Konto. */
  function writable(): boolean {
    const stored = store.read()
    return stored.ok || stored.reason === 'corrupt'
  }

  async function addNow({ provider, name: typed, folder: typedFolder, create }: NewAccount) {
    const name = parsedOr(accountName, typed)
    const folder = fromHome(typedFolder, folders.home(), platform)
    if (!name) return refused('invalid-name')
    if (nameTaken(current(), { provider, name })) return refused('duplicate-name')
    const problem = await folderProblem({ provider, folder, create })
    if (problem) return refused(problem)
    if (!writable()) return refused('unsaved')
    if ((await folders.kind(folder)) === 'missing' && 'reason' in (await folders.create(folder)))
      return refused('folder-failed')
    return change((accounts, removed) => {
      // Während der Prüfung des Ordners kann ein anderes Konto den Namen bekommen haben.
      if (nameTaken(accounts, { provider, name })) return refused('duplicate-name')
      // Derselbe Ordner bekommt seine alte Kennung: Chats, Inbox und Standardkonto finden ihn wieder (Q13).
      const back = removed.find((item) => isPlace(item, { provider, folder }))
      const id = back?.id ?? v.parse(instanceId, `${provider}:${randomUUID()}`)
      const account: Account = { id, provider, name, folder }
      return { account, accounts: [...accounts, account], removed: removed.filter((item) => item !== back) }
    })
  }

  async function remove(id: string): Promise<{ removed: true } | (Refusal & { running?: number })> {
    if (id === FIRST_ACCOUNT.id) return refused('first-account')
    if (!current().some((account) => account.id === id)) return refused('unknown-account')
    const count = await running(id).catch(() => undefined)
    if (count === undefined) return refused('sessions-unknown')
    if (count > 0) return { reason: 'sessions-running', running: count }
    const result = change((accounts, removed) => {
      const account = accounts.find((item) => item.id === id)
      if (!account) return refused('unknown-account')
      const { provider, folder } = account
      return {
        account,
        accounts: accounts.filter((item) => item !== account),
        removed: [...removed.filter((item) => !isPlace(item, account)), { id: account.id, provider, folder }]
      }
    })
    return 'reason' in result ? result : { removed: true }
  }

  /**
   * Setzt die gehashte Kontokennung aus der gelesenen Anmeldung; `undefined` nimmt sie weg. Was kein Hash ist,
   * lehnt es ab: Eine E-Mail-Adresse darf nie in die Datei. Ohne Änderung schreibt es nichts.
   */
  function setAccountId(
    id: string,
    hash: string | undefined
  ): { saved: true } | Refused<AccountReason | 'invalid-hash'> {
    const accountId = parsedOr(accountHash, hash)
    if (accountId !== hash) return { reason: 'invalid-hash' }
    const known = current().find((account) => account.id === id)
    if (known && known.accountId === accountId) return { saved: true }
    const result = replace(id, ({ accountId: _old, ...account }) => ({ ...account, ...(accountId && { accountId }) }))
    return 'reason' in result ? result : { saved: true }
  }

  /**
   * Merkt, womit der Ordner gerade angemeldet ist, und sagt, zu welchem früheren Konto er damit auch gehört (Q18).
   * Gespeichert wird hier nichts. Eine zum ersten Mal gelesene Kennung ist kein Wechsel.
   */
  function noteLogin(id: string, accountId: string | undefined): Account | undefined {
    const accounts = current().map((account) => withLogin(account))
    const before = accounts.find((account) => account.id === id)?.accountId
    seen.set(id, accountId)
    if (before && before !== accountId) loginChanged?.(id)
    return duplicateOf(
      accounts.map((account) => (account.id === id ? withLogin(account) : account)),
      id,
      platform
    )
  }
  /** Das Konto mit der zuletzt gelesenen Kennung, sonst mit der hinterlegten. */
  function withLogin(account: Account): Account {
    if (!seen.has(account.id)) return account
    const { accountId: _stored, ...rest } = account
    const accountId = seen.get(account.id)
    return { ...rest, ...(accountId && { accountId }) }
  }

  /** Ob der Ordner des Kontos zugänglich ist (mehrere-konten/08); ein unbekanntes meldet `accessOf`. */
  async function reachable(id: string): Promise<boolean> {
    const account = current().find((item) => item.id === id)
    return !account || (await isReachable(id, folders.kind(account.folder)))
  }

  return {
    list,
    /** Ein Ordner, wie das Fenster ihn zeigt. */
    shown,
    /** Das Konto und jedes weitere mit demselben Ordner: Eine Abmeldung dort träfe sie alle (mehrere-konten/07). */
    sharing(id: string): string[] {
      const accounts = current()
      const folder = accounts.find((account) => account.id === id)?.folder
      if (folder === undefined) return []
      // Das Konto selbst gehört immer dazu, auch wenn sich sein Pfad nicht vergleichen lässt: Leer hieße „keine Session“.
      return accounts
        .filter((account) => account.id === id || sameFolder(account.folder, folder, platform))
        .map((account) => account.id)
    },
    /** Die weiteren Konten für ihre Instanzen; fragt anders als `list` nicht nach Startzielen. */
    further: (): AccountPlace[] =>
      current()
        .filter(({ id }) => id !== FIRST_ACCOUNT.id)
        .map(({ id, folder }) => ({ id, folder })),
    add: (input: NewAccount) => serially('add', () => addNow(input)),
    rename(id: string, typed: string) {
      const name = parsedOr(accountName, typed)
      if (!name) return refused('invalid-name')
      return replace(id, (account, accounts) =>
        nameTaken(accounts, { provider: account.provider, name }, id) ? refused('duplicate-name') : { ...account, name }
      )
    },
    remove,
    setAccountId,
    /**
     * Womit eine Instanz startet und liest (mehrere-konten/03, 04): ihr Konfigurationsordner und die hinterlegte
     * Kontokennung. `inherited`: das erste Konto; es bekommt kein `CLAUDE_CONFIG_DIR`, sondern erbt die Umgebung wie
     * bisher. Mit gesetzter Variable suchte die CLI auch `.claude.json` im Ordner statt im Heimatordner. `undefined`:
     * kein Konto; dann nie still das erste nehmen.
     */
    accessOf(id: string): { folder: string; inherited: boolean; accountId?: string } | undefined {
      const account = current().find((item) => item.id === id)
      if (!account) return undefined
      const { folder, accountId } = account
      return { folder, inherited: id === FIRST_ACCOUNT.id, ...(accountId && { accountId }) }
    },
    reachable,
    /** Warum in dem Konto nichts beginnen darf, nach dem, was das Register weiß (mehrere-konten/08); fragt keine CLI. */
    async stopOf(id: string): Promise<AccountStop | undefined> {
      const accounts = current()
      if (!accounts.some((account) => account.id === id)) return 'account-missing'
      if (duplicateOf(accounts, id, platform)) return 'account-duplicate'
      return (await reachable(id)) ? undefined : 'account-unreachable'
    },
    /**
     * Ob das Kontingent des Kontos gelesen werden darf (mehrere-konten/09): ein doppeltes nie, damit dieselbe
     * Anmeldung nicht zweimal gefragt wird. Bei nur einem Konto gibt es nichts zu verwechseln, es liest wie bisher.
     */
    readable(id: string): Readable {
      const accounts = current()
      if (!accounts.some((account) => account.id === id) || duplicateOf(accounts, id, platform)) return false
      return accounts.length === 1 || (({ accountId }) => !noteLogin(id, accountId))
    },
    /**
     * Ob das Konto starten darf (mehrere-konten/04, D14): nicht, wenn es entfernt ist oder früher schon eingetragen
     * (Q18), auch wenn sich die Kennung nicht speichern lässt. Es übernimmt die gelesene Anmeldung, auch eine andere als
     * die hinterlegte; `undefined`: nicht lesbar, dann zählt der letzte Stand.
     */
    admit(id: string, login: AccountLogin | undefined): AccountStop | undefined {
      const account = current().find((item) => item.id === id)
      if (!account) return 'account-missing'
      const accountId = login ? login.accountId : withLogin(account).accountId
      const same = noteLogin(id, accountId)
      if (login) setAccountId(id, accountId)
      return same && 'account-duplicate'
    }
  }
}
export type AccountRegister = ReturnType<typeof createAccounts>
