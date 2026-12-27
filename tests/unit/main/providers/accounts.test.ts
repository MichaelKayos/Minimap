import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { createAccounts, createProviderRegistry } from '@src/main/providers'
import { instanceId } from '@src/shared/sessions/provider-target'
import { failingAppData, fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { memoryAccountFolders } from '@tests/fakes/account-folders'

const home = '/home/a/.claude'
const work = '/home/a/.claude-arbeit'
const hash = (digit: string) => digit.repeat(64)

function setup(
  options: Partial<Parameters<typeof createAccounts>[0]> & { appData?: ReturnType<typeof fakeAppData> } = {}
) {
  const { appData, ...parts } = options
  const memory = memoryAppData()
  const log = { info: vi.fn(), warn: vi.fn() }
  const changed = vi.fn()
  const disk = memoryAccountFolders([home, work, '/home/a/.claude-kunde'], {
    links: { '/link/arbeit': work },
    other: ['/home/a/datei']
  })
  const accounts = createAccounts({
    store: storedFile(appData ?? memory.appData, APP_FILES.accounts),
    folders: disk.folders,
    firstFolder: () => home,
    platform: 'posix',
    running: async () => 0,
    hasTarget: (id) => id === 'claude',
    changed,
    log,
    ...parts
  })
  const add = (name: string, folder: string, create = false) =>
    accounts.add({ provider: 'claude', name, folder, create })
  async function added(name: string, folder: string) {
    const result = await add(name, folder)
    if ('reason' in result) throw new Error(result.reason)
    return result.account
  }
  const stored = () =>
    memory.files.get(APP_FILES.accounts) as { accounts: Record<string, unknown>[]; removed?: unknown } | undefined
  return { accounts, add, added, stored, created: disk.created, changed, log }
}

describe('Konten auflisten', () => {
  it('hat nach dem Update genau das erste Konto mit dem Ordner von claudeDir() und schreibt dabei nichts', () => {
    const { accounts, stored } = setup()
    expect(accounts.list()).toEqual([
      { id: 'claude', provider: 'claude', name: 'Claude', folder: home, first: true, startable: true }
    ])
    expect(stored()).toBeUndefined()
    expect(accounts.accessOf('claude')).toEqual({ folder: home, inherited: true })
  })

  it('folgt einem anderen Ordner des ersten Kontos und nimmt dessen alte Kennung nicht mit', () => {
    let folder = home
    const { accounts } = setup({ firstFolder: () => folder })
    expect(accounts.setAccountId('claude', hash('a'))).toEqual({ saved: true })
    expect(accounts.accessOf('claude')?.accountId).toBe(hash('a'))
    folder = '/anders'
    expect(accounts.accessOf('claude')).toEqual({ folder: '/anders', inherited: true })
  })

  it('nennt mit einem Konto jedes weitere mit demselben Ordner (mehrere-konten/07)', async () => {
    let folder = home
    const { accounts, added } = setup({ firstFolder: () => folder })
    const { id } = await added('Arbeit', work)
    expect(accounts.sharing(id)).toEqual([id])
    folder = work
    expect(accounts.sharing(id)).toEqual(['claude', id])
    expect(accounts.sharing('claude:weg')).toEqual([])
  })

  it('protokolliert einen kaputten Eintrag einmal, ohne Werte', () => {
    const { appData } = memoryAppData({ [APP_FILES.accounts]: { accounts: [{ name: 'geheim' }] } })
    const { accounts, log } = setup({ appData })
    accounts.list()
    accounts.list()
    expect(log.info.mock.calls).toEqual([['accounts.invalid', { index: 0, reason: 'shape' }]])
  })
})

it('zählt ein Konto mit unvergleichbarem Pfad zu sich selbst: leer hieße beim Abmelden „keine Session“', () => {
  const { accounts } = setup({ firstFolder: () => 'C:\\Users\\a\\.claude' })
  expect(accounts.sharing('claude')).toEqual(['claude'])
})

describe('Konto eintragen', () => {
  it('speichert nur Kennung, Anbieter, Name und Ordner und vergibt eine eigene gültige Instanz-ID', async () => {
    const { accounts, added, stored, changed } = setup()
    const account = await added('  Arbeit ', work)
    expect(account).toMatchObject({ name: 'Arbeit', folder: work, first: false })
    expect(v.is(instanceId, account.id)).toBe(true)
    expect(account.id).not.toContain('rbeit')
    expect(stored()?.accounts.map((entry) => Object.keys(entry).sort())).toEqual([
      ['folder', 'id', 'name', 'provider'],
      ['folder', 'id', 'name', 'provider']
    ])
    expect(changed).toHaveBeenCalledWith(accounts.list())
    const other = await added('Kunde', '/home/a/.claude-kunde')
    expect(other.id).not.toBe(account.id)
  })

  it.each([
    ['', work, 'invalid-name'],
    ['claude', work, 'duplicate-name'],
    ['Neu', '.claude-neu', 'folder-not-absolute'],
    ['Neu', '~fremd/.claude-neu', 'folder-not-absolute'],
    ['Neu', '~/fehlt', 'folder-missing'],
    ['Neu', '/home/a/datei', 'not-a-folder'],
    ['Neu', '/home/a/fehlt', 'folder-missing'],
    ['Neu', home + '/', 'duplicate-folder']
  ] as const)('lehnt „%s“ in %s mit %s ab', async (name, folder, reason) => {
    const { add, stored, created } = setup()
    expect(await add(name, folder)).toEqual({ reason })
    expect(stored()).toBeUndefined()
    expect(created).toEqual([])
  })

  it('löst „~“ zum Heimatordner auf, speichert den vollen Pfad und zeigt ihn wieder kurz (mehrere-konten/06)', async () => {
    const { add, stored, accounts, created } = setup({ folders: memoryAccountFolders([], { home: '/home/a' }).folders })
    expect(await add('Labor', '~/.claude-labor')).toEqual({ reason: 'folder-missing' })
    expect(await add('Labor', '~/.claude-labor', true)).toMatchObject({ account: { folder: '~/.claude-labor' } })
    expect(stored()?.accounts.at(-1)).toMatchObject({ folder: '/home/a/.claude-labor' })
    expect(created).toEqual([])
    expect(accounts.list().map(({ folder }) => folder)).toEqual(['~/.claude', '~/.claude-labor'])
    expect(accounts.shown('/anders')).toBe('/anders')
  })

  it('erkennt denselben Ordner hinter einem Verweis, auch bei zwei gleichzeitigen Aufrufen', async () => {
    const { accounts, add } = setup()
    const results = await Promise.all([add('Arbeit', work), add('Zweites', '/link/arbeit')])
    expect(results[1]).toEqual({ reason: 'duplicate-folder' })
    expect(accounts.list()).toHaveLength(2)
  })

  it('legt einen fehlenden Ordner nur mit Bestätigung an und keinen vorhandenen', async () => {
    const { add, created } = setup()
    expect(await add('Arbeit', work, true)).toHaveProperty('account')
    expect(created).toEqual([])
    expect(await add('Labor', '/home/a/.claude-labor', true)).toHaveProperty('account')
    expect(created).toEqual(['/home/a/.claude-labor'])
  })

  it('meldet einen Ordner, der sich nicht anlegen lässt', async () => {
    const { add, stored } = setup({ folders: memoryAccountFolders([], { full: true }).folders })
    expect(await add('Labor', '/home/a/.claude-labor', true)).toEqual({ reason: 'folder-failed' })
    expect(stored()).toBeUndefined()
  })

  it('legt keinen Ordner an, wenn die Datei von einer neueren Fassung ist', async () => {
    const appData = fakeAppData({ read: () => ({ ok: false, reason: 'unsupported-version' }) })
    const { accounts, add, created } = setup({ appData })
    expect(await add('Labor', '/home/a/.claude-labor', true)).toEqual({ reason: 'unsaved' })
    expect(created).toEqual([])
    expect(accounts.rename('claude', 'Privat')).toEqual({ reason: 'unsaved' })
    expect(accounts.list()).toHaveLength(1)
  })

  it('meldet einen Schreibfehler, ohne zu werfen', async () => {
    const { add } = setup({ appData: failingAppData({ write: 'io' }) })
    expect(await add('Arbeit', work)).toEqual({ reason: 'unsaved' })
  })
})

describe('Konto umbenennen und entfernen', () => {
  it('behält beim Umbenennen die ID, auch beim ersten Konto', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    expect(accounts.rename(id, 'Firma')).toMatchObject({ account: { id, name: 'Firma', folder: work } })
    expect(accounts.rename(id, 'FIRMA')).toMatchObject({ account: { id, name: 'FIRMA' } })
    expect(accounts.rename('claude', 'firma')).toEqual({ reason: 'duplicate-name' })
    expect(accounts.rename('claude', 'Privat')).toMatchObject({
      account: { id: 'claude', name: 'Privat', first: true }
    })
    expect(accounts.rename(id, ' ')).toEqual({ reason: 'invalid-name' })
    expect(accounts.rename('claude:fehlt', 'X')).toEqual({ reason: 'unknown-account' })
  })

  it('entfernt nur aus der Liste und nie das erste Konto', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    expect(await accounts.remove('claude')).toEqual({ reason: 'first-account' })
    expect(await accounts.remove(id)).toEqual({ removed: true })
    expect(await accounts.remove(id)).toEqual({ reason: 'unknown-account' })
    expect(accounts.accessOf(id)).toBeUndefined()
    expect(await added('Arbeit', work)).toHaveProperty('id')
  })

  it('gibt demselben Ordner beim erneuten Eintragen seine alte Kennung, jedem anderen eine neue (Q13)', async () => {
    const { accounts, added, stored } = setup()
    const { id } = await added('Arbeit', work)
    accounts.setAccountId(id, hash('a'))
    await accounts.remove(id)
    // Gemerkt sind nur Ordner und Kennung, nicht die Anmeldung.
    expect(stored()?.removed).toEqual([{ id, provider: 'claude', folder: work }])
    expect((await added('Kunde', '/home/a/.claude-kunde')).id).not.toBe(id)
    expect(await added('Wieder da', work)).toMatchObject({ id, name: 'Wieder da' })
    expect(accounts.accessOf(id)).toEqual({ folder: work, inherited: false })
    expect(stored()?.removed).toEqual([])
  })

  it('lehnt ab, solange Sessions laufen oder sich das nicht feststellen lässt', async () => {
    const running = vi.fn<() => Promise<number | undefined>>()
    const { accounts, added } = setup({ running })
    const { id } = await added('Arbeit', work)
    running.mockResolvedValueOnce(2)
    expect(await accounts.remove(id)).toEqual({ reason: 'sessions-running', running: 2 })
    running.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('weg'))
    expect(await accounts.remove(id)).toEqual({ reason: 'sessions-unknown' })
    expect(await accounts.remove(id)).toEqual({ reason: 'sessions-unknown' })
    expect(accounts.list()).toHaveLength(2)
  })
})

describe('Gehashte Kontokennung', () => {
  it('macht den zweiten Ordner mit derselben Kennung zum doppelten Konto, bis das erste wegfällt (Q18)', async () => {
    const { accounts, added } = setup({ hasTarget: () => true })
    const a = await added('Arbeit', work)
    const b = await added('Kunde', '/home/a/.claude-kunde')
    accounts.setAccountId(b.id, hash('b'))
    accounts.setAccountId(a.id, hash('b'))
    const row = (id: string) => accounts.list().find((account) => account.id === id)
    expect(row(a.id)).toMatchObject({ startable: true })
    expect(row(a.id)).not.toHaveProperty('state')
    expect(row(b.id)).toMatchObject({ startable: false, state: { kind: 'duplicate', name: 'Arbeit' } })
    await accounts.remove(a.id)
    expect(row(b.id)).toMatchObject({ startable: true })
    expect(row(b.id)).not.toHaveProperty('state')
  })

  it('zeigt den gelesenen Zustand, bei einem doppelten Konto aber „gleiches Konto wie“ (mehrere-konten/06)', async () => {
    const { accounts, added } = setup({ stateOf: () => ({ kind: 'signed-in' }) })
    const { id } = await added('Arbeit', work)
    accounts.setAccountId('claude', hash('b'))
    accounts.setAccountId(id, hash('b'))
    expect(accounts.list().map(({ state }) => state)).toEqual([
      { kind: 'signed-in' },
      { kind: 'duplicate', name: 'Claude' }
    ])
  })

  it('nimmt nur einen Hash an, lässt sich leeren und steht nicht in der Liste für das Fenster', () => {
    const { accounts, stored } = setup()
    expect(accounts.setAccountId('claude', 'jemand@example.org')).toEqual({ reason: 'invalid-hash' })
    expect(stored()).toBeUndefined()
    accounts.setAccountId('claude', hash('c'))
    expect(JSON.stringify(accounts.list())).not.toContain(hash('c'))
    accounts.setAccountId('claude', undefined)
    expect(accounts.accessOf('claude')).not.toHaveProperty('accountId')
    expect(accounts.setAccountId('claude:fehlt', hash('c'))).toEqual({ reason: 'unknown-account' })
  })

  it('schreibt eine gleiche Kennung nicht noch einmal', () => {
    const { accounts, changed } = setup()
    accounts.setAccountId('claude', hash('c'))
    changed.mockClear()
    expect(accounts.setAccountId('claude', hash('c'))).toEqual({ saved: true })
    expect(changed).not.toHaveBeenCalled()
  })
})

it('bietet ein weiteres Konto nicht zum Start an, solange seine Instanz kein Startziel hat (mehrere-konten/04)', async () => {
  const registry = createProviderRegistry()
  const { accounts, added } = setup({
    hasTarget: (id) => registry.targets().some((target) => target.instanceId === id)
  })
  const { id } = await added('Arbeit', work)
  expect(accounts.list().find((account) => account.id === id)?.startable).toBe(false)
  expect(await registry.offer({ instanceId: id, kind: 'terminal' } as never)).toEqual({ reason: 'unknown-target' })
})

describe('Zugang vor dem Start (mehrere-konten/04)', () => {
  const login = (digit: string) => ({ accountId: hash(digit) })

  it('übernimmt, was der Ordner meldet, auch ein anderes Konto; eine nicht lesbare Anmeldung ändert nichts', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    for (const digit of ['a', 'b']) {
      expect(accounts.admit(id, login(digit))).toBeUndefined()
      expect(accounts.accessOf(id)?.accountId).toBe(hash(digit))
    }
    expect(accounts.admit(id, undefined)).toBeUndefined()
    expect(accounts.accessOf(id)?.accountId).toBe(hash('b'))
  })

  it('nimmt die Kennung weg, wenn die CLI kein Konto nennt, etwa beim Zugang über die API', () => {
    const { accounts } = setup()
    accounts.admit('claude', login('a'))
    expect(accounts.admit('claude', {})).toBeUndefined()
    expect(accounts.accessOf('claude')).not.toHaveProperty('accountId')
  })

  it('schreibt ohne genannte Kennung nichts', () => {
    const { accounts, stored } = setup()
    for (const unnamed of [undefined, {}]) expect(accounts.admit('claude', unnamed)).toBeUndefined()
    expect(stored()).toBeUndefined()
  })

  it('zwei Ordner ohne genanntes Konto gelten nicht als doppelt', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    expect(accounts.admit('claude', {})).toBeUndefined()
    expect(accounts.admit(id, {})).toBeUndefined()
  })

  it('ein doppeltes Konto startet nicht, bis sein Ordner anders angemeldet ist', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    expect(accounts.admit('claude', login('a'))).toBeUndefined()
    expect(accounts.admit(id, login('a'))).toBe('account-duplicate')
    expect(accounts.admit(id, undefined)).toBe('account-duplicate')
    expect(accounts.admit('claude', login('a'))).toBeUndefined()
    expect(accounts.admit(id, {})).toBeUndefined()
    expect(accounts.admit(id, login('b'))).toBeUndefined()
  })

  it('auch wenn sich die Kennung nicht speichern lässt; ein entferntes Konto nie', () => {
    const { accounts, log } = setup({ appData: failingAppData({ write: 'io' }) })
    expect(accounts.admit('claude', login('a'))).toBeUndefined()
    expect(log.warn).toHaveBeenCalled()
    for (const read of [undefined, {}, login('a')]) expect(accounts.admit('claude:weg', read)).toBe('account-missing')
  })

  it('meldet einen Wechsel der Anmeldung, nicht aber die erste oder dieselbe Kennung', () => {
    const loginChanged = vi.fn()
    const { accounts } = setup({ loginChanged })
    for (const read of [{}, login('a'), login('a'), undefined]) accounts.admit('claude', read)
    expect(loginChanged).not.toHaveBeenCalled()
    accounts.admit('claude', login('b'))
    accounts.admit('claude', {})
    accounts.admit('claude', {})
    expect(loginChanged.mock.calls).toEqual([['claude'], ['claude']])
  })
})

it('nennt ohne die CLI, warum ein Konto nichts beginnen darf (mehrere-konten/08)', async () => {
  const { accounts, added } = setup()
  const a = await added('Arbeit', work)
  const b = await added('Kunde', '/home/a/.claude-kunde')
  expect(await accounts.stopOf(b.id)).toBeUndefined()
  accounts.setAccountId(a.id, hash('a'))
  accounts.setAccountId(b.id, hash('a'))
  expect(await accounts.stopOf(a.id)).toBeUndefined()
  expect(await accounts.stopOf(b.id)).toBe('account-duplicate')
  expect(await accounts.stopOf('claude:fehlt')).toBe('account-missing')
  const gone = setup({ folders: { ...memoryAccountFolders([work]).folders } })
  const c = await gone.added('Arbeit', work)
  const away = createAccounts({
    store: { read: () => ({ ok: true, value: gone.stored() }), update: vi.fn(() => ({ ok: true }) as const) } as never,
    folders: memoryAccountFolders([]).folders,
    firstFolder: () => home,
    platform: 'posix',
    running: async () => 0,
    hasTarget: () => true,
    changed: vi.fn(),
    log: gone.log
  })
  expect(await away.stopOf(c.id)).toBe('account-unreachable')
  // Den Ordner des ersten Kontos legt die CLI bei der Anmeldung an: Ohne ihn ist es nur abgemeldet.
  expect(await away.stopOf('claude')).toBeUndefined()
})

describe('Kontingent lesen (mehrere-konten/09)', () => {
  const check = (accounts: ReturnType<typeof setup>['accounts'], id: string, login: string) => {
    const allowed = accounts.readable(id)
    return typeof allowed === 'boolean' ? allowed : allowed({ accountId: login })
  }

  it('fragt bei nur einem Konto nicht nach der Anmeldung, auch wenn eine Kennung hinterlegt ist', () => {
    const { accounts } = setup()
    accounts.setAccountId('claude', hash('a'))
    expect(accounts.readable('claude')).toBe(true)
    expect(accounts.readable('claude:weg')).toBe(false)
  })

  it('liest bei mehreren Konten jedes mit der Anmeldung seines Ordners und bindet dabei nichts', async () => {
    const { accounts, added, changed } = setup()
    const { id } = await added('Arbeit', work)
    accounts.setAccountId('claude', hash('a'))
    changed.mockClear()
    expect(check(accounts, 'claude', hash('a'))).toBe(true)
    expect(check(accounts, id, hash('b'))).toBe(true)
    // Der Ordner des ersten Kontos ist inzwischen anders angemeldet, und zwar wie „Arbeit“.
    expect(check(accounts, 'claude', hash('b'))).toBe(true)
    expect(check(accounts, id, hash('b'))).toBe(false)
    expect(accounts.accessOf(id)).not.toHaveProperty('accountId')
    expect(changed).not.toHaveBeenCalled()
  })

  it('liest dieselbe Anmeldung nur einmal, ob gebunden oder erst gesehen', async () => {
    const { accounts, added } = setup()
    const { id } = await added('Arbeit', work)
    expect(check(accounts, 'claude', hash('a'))).toBe(true)
    expect(check(accounts, id, hash('a'))).toBe(false)
    accounts.setAccountId('claude', hash('a'))
    accounts.setAccountId(id, hash('a'))
    expect(accounts.readable(id)).toBe(false)
    expect(check(accounts, 'claude', hash('a'))).toBe(true)
  })
})
