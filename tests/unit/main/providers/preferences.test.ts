import { jsonProviderProfile } from '@src/main/adapters/app-data/provider-profile'
import { memoryAppData } from '@tests/fakes/app-data'
import { describe, it, expect, vi } from 'vitest'
import { parse, safeParse } from 'valibot'
import { providers } from '@src/shared/contract/providers'
import { instanceId, providerTarget } from '@src/shared/sessions/provider-target'
import { createProviderPreferences } from '@src/main/providers'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'

const root = absolutePath('/a')
const chat = parse(providerTarget, { instanceId: 'codex', kind: 'native' })
const direct = parse(providerTarget, { instanceId: 'codex', kind: 'terminal' })
const primary = parse(providerTarget, { instanceId: 'claude', kind: 'terminal' })
const work = parse(instanceId, 'claude:arbeit')
const kunde = parse(instanceId, 'claude:kunde')
const baseline = { primary, folder: null, policy: null, remember: false, disabled: [] }
const initial = { ...baseline, expected: baseline, confirm: false }
function setup() {
  const { appData, files: saved } = memoryAppData()
  // Die Programmsuche im Speicher (cli-aufrufe/07): ein gewählter Pfad oder automatisch.
  const chosen: string | undefined = undefined
  const program = {
    chosen: (): string | undefined => chosen,
    locate: vi.fn(async (): Promise<{ file: string } | { reason: 'program-missing' }> => ({
      file: chosen ?? '/auto/codex'
    }))
  }
  const accounts = new Set([work, kunde])
  const preferences = createProviderPreferences(
    jsonProviderProfile(appData, 'posix'),
    () => primary,
    () => [primary, direct, chat, extra, ...[...accounts].map((id) => ({ instanceId: id, kind: 'terminal' as const }))],
    program
  )
  return { preferences, saved, program, accounts }
}
const extra = parse(providerTarget, { instanceId: 'extra', kind: 'terminal' })
describe('Lokale Anbietereinstellungen', () => {
  it.each(['io', 'corrupt', 'unsupported-version'] as const)(
    'sperrt bei %s den Zugriff und schreibt keine Ersatzwerte',
    (reason) => {
      const update = vi.fn(() => ({ ok: true }) as const)
      const prefs = createProviderPreferences(
        jsonProviderProfile({ read: () => ({ ok: false, reason }), update }, 'posix'),
        () => primary,
        () => [primary]
      )
      expect(prefs.get(root)).toEqual({ reason: 'storage' })
      expect(prefs.active(primary.instanceId)).toBe(false)
      expect(prefs.enabled(primary)).toBe(false)
      expect(prefs.save(root, initial)).toEqual({ reason: 'storage' })
      expect(update).not.toHaveBeenCalled()
    }
  )
  it('schaltet mit Claude auch jedes weitere Konto ab (mehrere-konten/09)', () => {
    const { preferences } = setup()
    const work = parse(providerTarget, { instanceId: 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11', kind: 'native' })
    expect(preferences.active(work.instanceId)).toBe(true)
    preferences.save(root, { ...initial, primary: chat, disabled: [primary.instanceId], confirm: true })
    expect(preferences.active(work.instanceId)).toBe(false)
    expect(preferences.enabled(work)).toBe(false)
  })
  it('lässt einen alten Entwurf im zweiten Fenster keine neuere Sperre überschreiben', () => {
    const { preferences } = setup()
    const first = { ...initial, policy: { trusted: false }, disabled: [chat.instanceId], confirm: true }
    expect(preferences.save(root, first)).toHaveProperty('value')
    expect(preferences.save(root, { ...initial, remember: true, confirm: true })).toEqual({ reason: 'stale' })
    expect(preferences.get(root)).toMatchObject({ value: { policy: { trusted: false }, disabled: [chat.instanceId] } })
    expect(safeParse(providers.savePreferences.input, { ...baseline, confirm: false }).success).toBe(false)
  })
  it('akzeptiert weitere registrierte Ziele ohne eine eigene Liste in den Einstellungen', () => {
    const { preferences } = setup()
    expect(preferences.save(root, { ...initial, primary: extra })).toMatchObject({ value: { primary: extra } })
  })
  it('Codex im Terminal ist ohne Schalter an, bis Codex als Anbieter abgeschaltet ist (mehrere-konten/15)', () => {
    const { preferences } = setup()
    expect(preferences.get(root)).toMatchObject({ value: { primary, folder: null, remember: false } })
    expect(preferences.enabled(direct)).toBe(true)
    expect(preferences.save(root, { ...initial, primary: direct })).toMatchObject({ value: { primary: direct } })
    expect(preferences.codexTerminal()).toEqual({ enabled: true })
    const expected = { ...baseline, primary: direct }
    const disable = { ...initial, ...expected, expected, disabled: [direct.instanceId], confirm: true }
    expect(preferences.save(root, disable)).toHaveProperty('value')
    expect(preferences.codexTerminal()).toEqual({ enabled: false })
  })
  it.each([true, false])('liest eine Datei mit dem früheren Schalter auf %s weiter (mehrere-konten/15)', (old) => {
    const { preferences, saved } = setup()
    const { folder: _folder, policy: _policy, ...stored } = baseline
    saved.set(APP_FILES.providerSettings, { defaults: { ...stored, primary: old ? direct : primary, direct: old } })
    expect(preferences.codexTerminal()).toEqual({ enabled: true })
    const { value } = preferences.get(root) as { value: object }
    expect(value).toMatchObject({ primary: old ? direct : primary })
    expect(value).not.toHaveProperty('direct')
    const expected = { ...baseline, primary: old ? direct : primary }
    expect(preferences.save(root, { ...initial, ...expected, expected, remember: true })).toHaveProperty('value')
    // Eine ältere Fassung verlangt den Schlüssel und liest die Datei weiter.
    expect(saved.get(APP_FILES.providerSettings)).toHaveProperty('defaults.direct', true)
  })
  it('merkt nur bei Zustimmung pro Ordner und verlangt eine Entscheidung beim Deaktivieren', () => {
    const { preferences } = setup()
    expect(preferences.remember(root, chat)).toMatchObject({ value: { last: null } })
    expect(preferences.save(root, { ...initial, remember: true })).toHaveProperty('value')
    expect(preferences.remember(root, chat)).toMatchObject({ value: { last: chat } })
    expect(preferences.get(absolutePath('/b'))).toMatchObject({ value: { last: null } })
    const disable = { ...initial, expected: { ...baseline, remember: true }, disabled: [chat.instanceId] }
    expect(preferences.save(root, disable)).toEqual({ reason: 'confirm-disable' })
    expect(preferences.enabled(chat)).toBe(true)
    expect(preferences.save(root, { ...disable, confirm: true })).toHaveProperty('value')
    expect(preferences.enabled(chat)).toBe(false)
  })
  it('erlaubt keine Programmdatei im Entwurf und prüft nur: Wählen und Zurücksetzen gehen über cliCalls.program', async () => {
    const { preferences, program } = setup()
    expect(safeParse(providers.savePreferences.input, { ...initial, file: '/tmp/other' }).success).toBe(false)
    // Die Route nimmt nur die Handlung „prüfen“, nie einen Pfad von der Seite (cli-aufrufe/07).
    expect(safeParse(providers.executable.input, '/tmp/other').success).toBe(false)
    expect(safeParse(providers.executable.input, 'choose').success).toBe(false)
    expect(safeParse(providers.executable.input, 'reset').success).toBe(false)
    expect(await preferences.executable()).toEqual({ value: '/auto/codex' })
    program.chosen = () => '/local/codex'
    expect(preferences.get(root)).toMatchObject({ value: { file: '/local/codex' } })
    program.locate.mockResolvedValueOnce({ reason: 'program-missing' })
    expect(await preferences.executable()).toEqual({ reason: 'not-installed' })
    program.locate.mockResolvedValueOnce({ file: 'relativ/codex' })
    expect(await preferences.executable()).toEqual({ reason: 'incompatible' })
  })
  it('Standardkonto: das des Ordners, sonst das globale, sonst das erste (mehrere-konten/06)', () => {
    const { preferences, saved, accounts } = setup()
    const other = absolutePath('/b')
    expect(preferences.defaultAccount(root)).toBe('claude')
    const all = { ...initial, account: work }
    expect(preferences.save(root, all)).toMatchObject({ value: { account: work } })
    expect(preferences.save(root, all)).toEqual({ reason: 'stale' })
    const expected = { ...baseline, account: work }
    expect(preferences.save(root, { ...initial, ...expected, folderAccount: kunde, expected })).toHaveProperty('value')
    expect(preferences.defaultAccount(root)).toBe(kunde)
    expect(preferences.defaultAccount(other)).toBe(work)
    expect(saved.get(APP_FILES.providerSettings)).toMatchObject({ account: work, [`account:${root}`]: kunde })
    // Unter `defaults` steht nichts Neues: Eine ältere Fassung liest die Datei weiter.
    expect(saved.get(APP_FILES.providerSettings)).toHaveProperty(
      'defaults',
      expect.not.objectContaining({ account: work })
    )

    // Ein entferntes Konto bleibt das Standardkonto, damit kein Lauf still in ein anderes ausweicht (mehrere-konten/08).
    accounts.delete(kunde)
    accounts.delete(work)
    expect(preferences.defaultAccount(root)).toBe(kunde)
    expect(preferences.defaultAccount(other)).toBe(work)
    const stored = { ...baseline, account: work, folderAccount: kunde }
    // Ein anderes Speichern ändert es nicht, erst eine neue Wahl.
    const kept = { ...stored, remember: true, expected: stored, confirm: false }
    expect(preferences.save(root, kept)).toMatchObject({ value: { account: work, folderAccount: kunde } })
    const next = { ...baseline, remember: true, expected: { ...stored, remember: true }, confirm: false }
    expect(preferences.save(root, { ...next, account: kunde })).toEqual({ reason: 'invalid-options' })
    expect(preferences.save(root, next)).toHaveProperty('value')
    expect(preferences.defaultAccount(root)).toBe('claude')
    expect(Object.keys(saved.get(APP_FILES.providerSettings) as object).filter((key) => /account/.test(key))).toEqual(
      []
    )
  })
  it('Standardkonto: nimmt nur ein eingetragenes Konto von Claude, ein kaputter Eintrag gilt nicht, ein unbekanntes bleibt (mehrere-konten/06, 08)', () => {
    const { preferences, saved } = setup()
    expect(preferences.save(root, { ...initial, account: chat.instanceId })).toEqual({ reason: 'invalid-options' })
    saved.set(APP_FILES.providerSettings, { account: 7, [`account:${root}`]: 'claude:fehlt' })
    expect(preferences.defaultAccount(root)).toBe('claude:fehlt')
    expect(preferences.defaultAccount(absolutePath('/b'))).toBe('claude')
    saved.set(APP_FILES.providerSettings, { defaults: { fremd: true } })
    expect(preferences.defaultAccount(root)).toBeUndefined()
  })
  it('Kontoauswahl: speichert je Ordner, behält sie beim Standardkonto und nimmt sie ganz zurück (mehrere-konten/18)', () => {
    const { preferences, saved } = setup()
    const read = preferences.get(root)
    if ('reason' in read) throw Error(read.reason)
    const { file: _file, last: _last, ...expected } = read.value
    const folderAccounts = ['claude', chat.instanceId] as never[]
    const chosen = { ...expected, folderAccounts }
    expect(preferences.save(root, { ...chosen, expected, confirm: false })).toMatchObject({ value: { folderAccounts } })
    expect(saved.get(APP_FILES.providerSettings)).toHaveProperty([`accounts:${root}`], folderAccounts)
    // Darin und im Worktree daneben gilt sie mit, ohne dort gespeichert zu sein; ein Speichern dort bleibt möglich.
    for (const path of [`${root}/web`, `${root}.worktrees/x`]) {
      const below = preferences.get(absolutePath(path))
      expect(below).toMatchObject({ value: { inheritedAccounts: folderAccounts } })
      expect('value' in below && below.value).not.toHaveProperty('folderAccounts')
      expect(preferences.save(absolutePath(path), { ...expected, expected, confirm: false })).toHaveProperty('value')
    }
    expect(preferences.get(root)).not.toHaveProperty('value.inheritedAccounts')
    const other = preferences.get(absolutePath('/b'))
    expect('value' in other && other.value).not.toHaveProperty('folderAccounts')
    expect(preferences.save(root, { ...expected, expected, confirm: false })).toEqual({ reason: 'stale' })
    const kept = { ...chosen, remember: !chosen.remember, expected: chosen, confirm: false }
    expect(preferences.save(root, kept)).toMatchObject({ value: { folderAccounts } })
    const last = {
      ...expected,
      remember: kept.remember,
      expected: { ...chosen, remember: kept.remember },
      confirm: false
    }
    expect(preferences.save(root, last)).toHaveProperty('value')
    expect(saved.get(APP_FILES.providerSettings)).not.toHaveProperty([`accounts:${root}`])
  })
  it('verweigert beschädigte Vorgaben', async () => {
    const { preferences, saved } = setup()
    saved.set(APP_FILES.providerSettings, { defaults: { direct: true, command: 'other' } })
    expect(preferences.codexTerminal()).toEqual({ enabled: false })
    expect(preferences.get(root)).toEqual({ reason: 'storage' })
    expect(await preferences.executable()).toEqual({ reason: 'storage' })
  })
})

it('meldet einen Abbruch zwischen Vorgaben und Ordnerregel und behält die frühere Sperre', () => {
  const { appData } = memoryAppData({ [APP_FILES.providerPolicy]: { [root]: { trusted: false } } })
  const store = jsonProviderProfile(appData, 'posix')
  const prefs = createProviderPreferences(
    store,
    () => primary,
    () => [primary]
  )
  const write = appData.update
  appData.update = (file, change, options) =>
    file === APP_FILES.providerPolicy ? { ok: false, reason: 'io' } : write(file, change, options)
  expect(prefs.save(root, { ...initial, expected: { ...baseline, policy: { trusted: false } } })).toEqual({
    reason: 'storage'
  })
  expect(prefs.get(root)).toMatchObject({ value: { policy: { trusted: false } } })
})
