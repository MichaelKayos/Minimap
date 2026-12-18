import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { targets, type ProviderPreferences } from '@src/shared/provider-settings'
import { providerTarget } from '@src/shared/sessions/provider-offer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsProviders from '@src/renderer/src/components/settings/SettingsProviders.vue'

const initial: ProviderPreferences = {
  primary: targets.background,
  folder: null,
  last: null,
  policy: null,
  file: null,
  remember: false,
  direct: false,
  disabled: []
}
const extra = parse(providerTarget, { instanceId: 'extra', kind: 'terminal' })

type Reply = { value: ProviderPreferences } | { reason: 'stale' | 'confirm-disable' | 'invalid-options' }

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

async function setup(
  options: { stored?: Partial<ProviderPreferences>; replies?: Reply[]; language?: 'de' | 'en' } = {}
) {
  const stored = { ...initial, ...options.stored }
  const replies = [...(options.replies ?? [])]
  const preferences = vi.fn(async () => ({ value: stored }))
  const savePreferences = vi.fn(
    async ({ expected: _expected, confirm: _confirm, ...input }: Record<string, unknown>) =>
      replies.shift() ?? { value: { ...initial, ...input, last: null, file: null } }
  )
  const mounted = mountWithApp(SettingsProviders, {
    attach: true,
    language: options.language ?? 'de',
    api: {
      providers: {
        preferences,
        targets: async () => [...Object.values(targets), extra],
        savePreferences,
        executable: vi.fn(async () => ({ value: '/usr/bin/codex' }))
      }
    }
  })
  unmount = () => mounted.wrapper.unmount()
  await flushPromises()
  return { ...mounted, preferences, savePreferences }
}

type Wrapper = Awaited<ReturnType<typeof setup>>['wrapper']
const save = async (wrapper: Wrapper) => {
  await wrapper.get('button.save').trigger('click')
  await flushPromises()
}

describe('Gruppe Anbieter auf der Seite Einstellungen (app-rahmen/76)', () => {
  it('zeigt Vorgaben, Tastenkürzel, Installationen mit Verbindungen und Diagnose und Regeln, ohne Hinweissatz und Überspringen', async () => {
    const { wrapper, api } = await setup()
    // Ohne Installation oder Anmeldung: Beim Öffnen prüft die Gruppe keine Verbindung.
    expect(api.native.connection).not.toHaveBeenCalled()
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      'Vorgaben',
      'Installationen',
      'Regeln für diesen Ordner'
    ])
    const captions = wrapper.findAll('label.field .caption').map((caption) => caption.text())
    expect(captions).toEqual(['Für alle Ordner', 'Für diesen Ordner'])
    const text = wrapper.text()
    expect(text).toContain('Letzte Auswahl pro Ordner merken')
    expect(wrapper.findAll('summary').map((summary) => summary.text())).toEqual(
      expect.arrayContaining(['Tastenkürzel', 'Lokale Diagnose'])
    )
    expect(text).toContain('extra')
    expect(text).not.toContain('Auch ohne Installation')
    expect(text).not.toContain('Überspringen')
    expect(wrapper.find('dialog').exists()).toBe(false)
  })

  it('zeigt nicht gesetzte Rechte als erlaubt und bewahrt die geladene Fassung beim Speichern', async () => {
    const { wrapper, savePreferences } = await setup({ stored: { policy: { trusted: true } } })
    const options = wrapper.findAll<HTMLInputElement>('.policy input')
    expect(options.map((item) => item.element.checked)).toEqual([true, false, true, true])
    await save(wrapper)
    expect(savePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        policy: { trusted: true, autonomous: true, handoffs: true },
        expected: expect.objectContaining({ policy: { trusted: true } })
      })
    )
  })

  it('Speichern schreibt ProviderPreferences und die Tastenkürzel; die Seite bleibt mit neuem Entwurf stehen', async () => {
    const { wrapper, api, savePreferences } = await setup()
    const choice = wrapper.get<HTMLSelectElement>('.fields select')
    choice.element.selectedIndex = choice.findAll('option').findIndex((option) => option.text() === 'Codex · Chat')
    await choice.trigger('change')
    expect(wrapper.get('small[role=status]').text()).toContain('Windows x64')
    const slot = wrapper.get<HTMLSelectElement>('details select')
    slot.element.selectedIndex = slot.findAll('option').findIndex((option) => option.text() === 'Anbieter')
    await slot.trigger('change')
    expect(savePreferences).not.toHaveBeenCalled()
    await save(wrapper)
    expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ primary: targets.chat, confirm: false }))
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'preferredSessionKind', value: 'native' })
    expect(useSettingsStore().values.providerActions).toEqual({ 'provider-first': 'settings' })
    expect(wrapper.get('.saved').text()).toBe('Gespeichert')
    expect(document.activeElement).toBe(wrapper.get('button.save').element)
    // Der neue Entwurf erwartet den gespeicherten Stand.
    await save(wrapper)
    expect(savePreferences).toHaveBeenLastCalledWith(
      expect.objectContaining({ expected: expect.objectContaining({ primary: targets.chat }) })
    )
    // Eine neue Änderung ist nicht mehr gespeichert.
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(wrapper.find('.saved').exists()).toBe(false)
  })

  it('fragt vor dem Abschalten einer Installation; Abbrechen schreibt nichts, Bestätigen speichert mit confirm', async () => {
    const { wrapper, savePreferences, api } = await setup()
    await wrapper.get('input.instance').setValue(false)
    await save(wrapper)
    expect(wrapper.text()).toContain('Nur neue Starts sperren')
    expect(savePreferences).not.toHaveBeenCalled()
    expect(api.native.signIn).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(wrapper.get('button.cancel').element)
    await wrapper.get('button.cancel').trigger('click')
    await flushPromises()
    expect(wrapper.find('.confirmation').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('button.save').element)
    await save(wrapper)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ disabled: ['claude'], confirm: true })
    )
    expect(document.activeElement).toBe(wrapper.get('button.save').element)
  })

  it('fragt auch, wenn Codex im Terminal ausgeschaltet wird; Escape bricht die Rückfrage ab', async () => {
    const { wrapper, savePreferences } = await setup({ stored: { direct: true } })
    await wrapper.get('input.direct').setValue(false)
    await save(wrapper)
    const confirmation = wrapper.get('.confirmation')
    expect(confirmation.get('[role=alert]').text()).toContain('Nur neue Starts sperren')
    await confirmation.trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(wrapper.find('.confirmation').exists()).toBe(false)
    expect(savePreferences).not.toHaveBeenCalled()
  })

  it('meldet der Hauptprozess confirm-disable, folgt dieselbe Rückfrage', async () => {
    const { wrapper, savePreferences } = await setup({ replies: [{ reason: 'confirm-disable' }] })
    await save(wrapper)
    expect(wrapper.find('.confirmation').exists()).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('button.cancel').element)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(savePreferences).toHaveBeenLastCalledWith(expect.objectContaining({ confirm: true }))
    expect(wrapper.find('.confirmation').exists()).toBe(false)
  })

  it('stale zeigt den Satz für die Seite und „Neu laden“, das den Entwurf neu lädt', async () => {
    const { wrapper, preferences } = await setup({ replies: [{ reason: 'stale' }] })
    await wrapper.get('input[type=checkbox]').setValue(true)
    await save(wrapper)
    const alert = wrapper.get('.problem [role=alert]')
    expect(alert.text()).toContain('in einem anderen Fenster geändert')
    expect(alert.text()).not.toContain('Dialog')
    expect(preferences).toHaveBeenCalledOnce()
    await wrapper.get('button.reload').trigger('click')
    await flushPromises()
    expect(preferences).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.problem').exists()).toBe(false)
    expect(wrapper.get<HTMLInputElement>('input[type=checkbox]').element.checked).toBe(false)
  })

  it('invalid-options steht als Alarm, auf Englisch ohne „dialog“ im Satz zu stale', async () => {
    const { wrapper } = await setup({ replies: [{ reason: 'invalid-options' }, { reason: 'stale' }], language: 'en' })
    await save(wrapper)
    expect(wrapper.get('.problem [role=alert]').text()).not.toBe('')
    expect(wrapper.find('button.reload').exists()).toBe(false)
    await save(wrapper)
    expect(wrapper.get('.problem [role=alert]').text()).not.toMatch(/dialog/i)
    expect(wrapper.get('button.reload').text()).toBe('Reload')
  })

  it('Tastatur: jedes Feld und Speichern liegen in der Tab-Reihenfolge', async () => {
    const { wrapper } = await setup()
    const controls = wrapper.findAll('select, input, button, summary')
    expect(controls.length).toBeGreaterThan(5)
    for (const control of controls) expect(control.attributes('tabindex')).toBeUndefined()
    // Gesperrt ist nur, was gerade nichts tun kann, etwa „Zurücksetzen“ ohne eigenen Programmpfad.
    for (const field of [...wrapper.findAll('select, input, summary'), wrapper.get('button.save')])
      expect(field.attributes('disabled')).toBeUndefined()
    for (const button of wrapper.findAll('button')) expect(button.attributes('type')).toBe('button')
    expect(wrapper.get('button.save').text()).toBe('Speichern')
  })
})

it('übernimmt Gemini als gemeinsames Ziel und Vorgabe für die Einrichtung', async () => {
  const { wrapper, savePreferences, api } = await setup()
  const choice = wrapper.get<HTMLSelectElement>('.fields select')
  choice.element.selectedIndex = choice.findAll('option').findIndex((option) => option.text() === 'Gemini · Terminal')
  await choice.trigger('change')
  await save(wrapper)
  expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ primary: targets.gemini }))
  expect(api.settings.set).toHaveBeenCalledWith({ key: 'defaultProvider', value: 'gemini' })
  wrapper.unmount()
})
