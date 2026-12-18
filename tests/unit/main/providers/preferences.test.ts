import { describe, it, expect, vi } from 'vitest'
import { parse, safeParse } from 'valibot'
import { providers } from '@src/shared/contract/providers'
import { providerTarget } from '@src/shared/sessions/provider-offer'
import { createProviderPreferences } from '@src/main/providers'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'

const root = absolutePath('/a')
const chat = parse(providerTarget, { instanceId: 'codex', kind: 'native' })
const direct = parse(providerTarget, { instanceId: 'codex', kind: 'terminal' })
const primary = parse(providerTarget, { instanceId: 'claude', kind: 'terminal' })
const baseline = { primary, folder: null, policy: null, remember: false, direct: false, disabled: [] }
const initial = { ...baseline, expected: baseline, confirm: false }
function setup() {
  const saved = new Map<string, Record<string, unknown>>()
  const data: Pick<AppData, 'readChecked' | 'setKey'> = {
    readChecked: (file) => ({ ok: true, value: saved.get(file) }),
    setKey(file, key, value) {
      saved.set(file, { ...saved.get(file), [key]: value })
    }
  }
  const resolve = vi.fn(async (file?: string) => ({ value: file ?? '/auto/codex' }))
  const preferences = createProviderPreferences(
    data,
    () => primary,
    () => [primary, direct, chat, extra],
    resolve
  )
  return { preferences, saved, resolve }
}
const extra = parse(providerTarget, { instanceId: 'extra', kind: 'terminal' })
describe('Lokale Anbietereinstellungen', () => {
  it.each(['io', 'corrupt', 'unsupported-version'] as const)(
    'sperrt bei %s den Zugriff und schreibt keine Ersatzwerte',
    (reason) => {
      const setKey = vi.fn()
      const prefs = createProviderPreferences(
        { readChecked: () => ({ ok: false, reason }), setKey },
        () => primary,
        () => [primary]
      )
      expect(prefs.get(root)).toEqual({ reason: 'storage' })
      expect(prefs.active(primary.instanceId)).toBe(false)
      expect(prefs.enabled(primary)).toBe(false)
      expect(prefs.save(root, initial)).toEqual({ reason: 'storage' })
      expect(setKey).not.toHaveBeenCalled()
    }
  )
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
  it('belässt die alte Vorgabe und sperrt das experimentelle Terminal bis zur Freigabe', () => {
    const { preferences } = setup()
    expect(preferences.get(root)).toMatchObject({ value: { primary, folder: null, remember: false, direct: false } })
    expect(preferences.codexTerminal()).toEqual({ enabled: false })
    expect(preferences.enabled(direct)).toBe(false)
    expect(preferences.save(root, { ...initial, primary: direct })).toEqual({ reason: 'invalid-options' })
    expect(preferences.save(root, { ...initial, direct: true, primary: direct })).toHaveProperty('value')
    expect(preferences.codexTerminal()).toEqual({ enabled: true })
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
  it('erlaubt keine Programmdatei im Entwurf und übernimmt nur geprüfte lokale Wahlen für neue Starts', async () => {
    const { preferences, resolve } = setup()
    expect(safeParse(providers.savePreferences.input, { ...initial, file: '/tmp/other' }).success).toBe(false)
    await preferences.executable(
      'choose',
      async () => '/local/codex',
      () => true
    )
    const before = preferences.codexTerminal()
    expect(before.file).toBe('/local/codex')
    await preferences.executable(
      'test',
      async () => null,
      () => true
    )
    expect(resolve).toHaveBeenLastCalledWith('/local/codex')
    await preferences.executable(
      'reset',
      async () => null,
      () => true
    )
    expect(preferences.codexTerminal().file).toBeUndefined()
    expect(before.file).toBe('/local/codex')
  })
  it('hält bei einem Ordnerwechsel die Auswahl zurück und verweigert beschädigte Vorgaben', async () => {
    const { preferences, saved } = setup()
    expect(
      await preferences.executable(
        'choose',
        async () => '/x',
        () => false
      )
    ).toEqual({ reason: 'canceled' })
    saved.set(APP_FILES.providerSettings, { defaults: { direct: true, command: 'other' } })
    expect(preferences.codexTerminal()).toEqual({ enabled: false })
    expect(preferences.get(root)).toEqual({ reason: 'storage' })
  })
})
