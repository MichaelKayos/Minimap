import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { targets } from '@src/shared/provider-settings'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { choose, deadline, row, setup, unmounted, useProviderTimers, type Wrapper } from './provider-defaults.testutil'

useProviderTimers()

describe('Anbieter › Vorgaben in Zeilen (app-rahmen/86, Entscheidungen 9 und 16)', () => {
  it('„Standard-Anbieter“ zweimal mit der Geltung an der Zeile, Tastenkürzel, Installationen und Regeln an der Unterüberschrift', async () => {
    const { wrapper } = await setup()
    const pair = wrapper.findAll('.settings-row').filter((item) => item.text().startsWith('Standard-Anbieter'))
    expect(pair.map((item) => item.get('.settings-row-scope').text())).toEqual(['Alle Ordner', 'Dieser Ordner'])
    expect(wrapper.findAll('h2').map((heading) => [heading.text(), heading.attributes('data-setting')])).toEqual([
      ['TastenkürzelAlle Ordner', 'shortcuts'],
      ['InstallationenAlle Ordner', 'installations'],
      ['RegelnDieser Ordner', 'policy']
    ])
    expect(row(wrapper, 'remember').find('.settings-row-scope').exists()).toBe(false)
    for (const setting of ['default-provider', 'remember', 'managed']) row(wrapper, setting)
    expect(wrapper.text()).toContain('extra')
    expect(wrapper.text()).not.toContain('Speichern')
    expect(wrapper.find('small[role=status]').exists()).toBe(false)
  })

  it('Codex im Terminal hat keinen Schalter und steht als Vorgabe zur Wahl (mehrere-konten/15)', async () => {
    const { wrapper, savePreferences } = await setup()
    expect(wrapper.find('[data-setting="direct"]').exists()).toBe(false)
    await choose(wrapper, 'default-provider', 'Codex · Terminal')
    await deadline()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ primary: targets.direct }))
  })

  it('nicht gesetzte Rechte gelten als erlaubt; eine Änderung bewahrt die geladene Fassung als expected', async () => {
    const { wrapper, savePreferences } = await setup({ stored: { policy: { trusted: true } } })
    const options = wrapper.findAll<HTMLInputElement>('[data-setting^="policy-"] input')
    expect(options.map((item) => item.element.checked)).toEqual([true, false, true, true])
    await options[1]!.setValue(true)
    await deadline()
    expect(savePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        policy: { trusted: true, readOnly: true, autonomous: true, handoffs: true },
        expected: expect.objectContaining({ policy: { trusted: true } })
      })
    )
  })

  it('„Lokale Einschränkungen festlegen“ legt vorsichtige Rechte an und nimmt sie wieder weg', async () => {
    const { wrapper } = await setup()
    await row(wrapper, 'managed').get('input').setValue(true)
    const options = wrapper.findAll<HTMLInputElement>('[data-setting^="policy-"] input')
    expect(options.map((item) => item.element.checked)).toEqual([false, true, false, false])
    await row(wrapper, 'managed').get('input').setValue(false)
    expect(wrapper.find('[data-setting^="policy-"]').exists()).toBe(false)
  })
})

describe('Anbieter › Vorgaben sofort gespeichert (app-rahmen/86, Entscheidung 4)', () => {
  it('eine Änderung schreibt nach der Frist genau einmal; die Tastenkürzel folgen settings.values.providerActions', async () => {
    const { wrapper, api, savePreferences } = await setup()
    await choose(wrapper, 'default-provider', 'Codex · Chat')
    await choose(wrapper, 'shortcut-provider-first', 'Anbieter')
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1)
    await flushPromises()
    expect(savePreferences).not.toHaveBeenCalled()
    await deadline()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ primary: targets.chat, confirm: false })
    )
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'preferredSessionKind', value: 'native' })
    expect(useSettingsStore().values.providerActions).toEqual({ 'provider-first': 'settings' })
    await deadline()
    await deadline()
    expect(savePreferences).toHaveBeenCalledOnce()
    // Der neue Entwurf erwartet den gespeicherten Stand.
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    expect(savePreferences).toHaveBeenLastCalledWith(
      expect.objectContaining({ remember: true, expected: expect.objectContaining({ primary: targets.chat }) })
    )
  })

  it('ein neu geladener Entwurf schreibt nichts, weder beim Öffnen noch nach „Neu laden“', async () => {
    const { wrapper, savePreferences, preferences } = await setup({ replies: [{ reason: 'stale' }] })
    await deadline()
    expect(savePreferences).not.toHaveBeenCalled()
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    await wrapper.get('button.reload').trigger('click')
    await flushPromises()
    await deadline()
    expect(preferences).toHaveBeenCalledTimes(2)
    expect(savePreferences).toHaveBeenCalledOnce()
  })

  it('wer den Abschnitt verlässt, schreibt eine wartende Änderung sofort', async () => {
    const { wrapper, savePreferences } = await setup()
    await row(wrapper, 'remember').get('input').setValue(true)
    unmounted(wrapper)
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ remember: true }))
  })

  it('ein Kürzel mit einem Ziel bleibt beim Schreiben erhalten', async () => {
    const { wrapper, savePreferences } = await setup({ shortcuts: { 'provider-first': targets.chat } })
    expect(
      row(wrapper, 'shortcut-provider-first').get<HTMLSelectElement>('select').element.selectedIndex
    ).toBeGreaterThan(2)
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    expect(savePreferences).toHaveBeenCalledOnce()
    expect(wrapper.find('.provider-problem').exists()).toBe(false)
    expect(useSettingsStore().values.providerActions).toEqual({ 'provider-first': targets.chat })
  })

  it('eine Änderung während des Schreibens schreibt danach, auch wenn der Abschnitt inzwischen ausgehängt ist', async () => {
    const { wrapper, savePreferences } = await setup()
    const reply = savePreferences.getMockImplementation()!
    let finish = () => {}
    savePreferences.mockImplementationOnce(async (input) => {
      await new Promise<void>((resolve) => (finish = resolve))
      return reply(input)
    })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    await choose(wrapper, 'default-provider', 'Codex · Chat')
    await deadline()
    unmounted(wrapper)
    finish()
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledTimes(2)
    expect(savePreferences.mock.calls[1]![0]).toMatchObject({
      remember: true,
      primary: targets.chat,
      expected: expect.objectContaining({ remember: true })
    })
  })

  it('Gemini wird gemeinsames Ziel und Vorgabe für die Einrichtung', async () => {
    const { wrapper, savePreferences, api } = await setup()
    await choose(wrapper, 'default-provider', 'Gemini · Terminal')
    await deadline()
    expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ primary: targets.gemini }))
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'defaultProvider', value: 'gemini' })
  })

  it('stale zeigt den Satz für die Seite und „Neu laden“, das den gespeicherten Stand zurückholt', async () => {
    const { wrapper, preferences } = await setup({ replies: [{ reason: 'stale' }] })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    const alert = wrapper.get('.provider-problem [role=alert]')
    expect(alert.text()).toContain('in einem anderen Fenster geändert')
    expect(alert.text()).not.toContain('Dialog')
    await wrapper.get('button.reload').trigger('click')
    await flushPromises()
    expect(preferences).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.provider-problem').exists()).toBe(false)
    expect(row(wrapper, 'remember').get<HTMLInputElement>('input').element.checked).toBe(false)
  })

  it('invalid-options steht als Alarm ohne „Neu laden“; auf Englisch ohne „dialog“ im Satz zu stale', async () => {
    const { wrapper } = await setup({ replies: [{ reason: 'invalid-options' }, { reason: 'stale' }], language: 'en' })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    expect(wrapper.get('.provider-problem [role=alert]').text()).not.toBe('')
    expect(wrapper.find('button.reload').exists()).toBe(false)
    await row(wrapper, 'remember').get('input').setValue(false)
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    expect(wrapper.get('.provider-problem [role=alert]').text()).not.toMatch(/dialog/i)
    expect(wrapper.get('button.reload').text()).toBe('Reload')
  })

  it('Tastatur: jedes Feld liegt in der Tab-Reihenfolge, jeder Knopf ist type=button', async () => {
    const { wrapper } = await setup({ replies: [{ reason: 'confirm-disable' }] })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    const controls = wrapper.findAll('select, input, button')
    expect(controls.length).toBeGreaterThan(5)
    for (const control of controls) {
      expect(control.attributes('tabindex')).toBeUndefined()
      expect(control.attributes('disabled')).toBeUndefined()
    }
    for (const button of wrapper.findAll('button')) expect(button.attributes('type')).toBe('button')
  })
})

describe('Anbieter › Vorgaben: Rückfrage beim Abschalten in der Zeile (app-rahmen/86, Entscheidung 4)', () => {
  const instance = (wrapper: Wrapper, id: string) => row(wrapper, `instance-${id}`)

  it('steht sofort direkt unter der Zeile mit ihrem Namen, Fokus auf „Abbrechen“, die Zeile sagt „Wartet“', async () => {
    const { wrapper, savePreferences, api } = await setup()
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    const next = instance(wrapper, 'claude').element.nextElementSibling
    expect(next?.classList.contains('settings-confirm')).toBe(true)
    const question = wrapper.get('.settings-confirm')
    expect(question.get('[role=alert]').text()).toBe('Claude Code abschalten? Laufende Sessions bleiben offen.')
    expect(document.activeElement).toBe(question.get('button.cancel').element)
    expect(instance(wrapper, 'claude').get('.state').text()).toBe('Wartet')
    expect(instance(wrapper, 'codex').get('.state').text()).toBe('Aktiv')
    await deadline()
    expect(savePreferences).not.toHaveBeenCalled()
    expect(api.native.signIn).not.toHaveBeenCalled()
  })

  it('„Abbrechen“ nimmt das Abschalten zurück, schreibt ohne andere Änderung nichts und gibt den Fokus dem Haken zurück', async () => {
    const { wrapper, savePreferences, preferences } = await setup()
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    await wrapper.get('.settings-confirm button.cancel').trigger('click')
    await flushPromises()
    await deadline()
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(preferences).toHaveBeenCalledOnce()
    expect(savePreferences).not.toHaveBeenCalled()
    const box = instance(wrapper, 'claude').get<HTMLInputElement>('input')
    expect(box.element.checked).toBe(true)
    expect(instance(wrapper, 'claude').get('.state').text()).toBe('Aktiv')
    expect(document.activeElement).toBe(box.element)
  })

  it('Bestätigen schreibt mit confirm; danach steht die Installation als „Deaktiviert“', async () => {
    const { wrapper, savePreferences } = await setup()
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    await wrapper.get('.settings-confirm button.confirm').trigger('click')
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ disabled: ['claude'], confirm: true })
    )
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(instance(wrapper, 'claude').get('.state').text()).toBe('Deaktiviert')
  })

  it('Esc bricht ab wie „Abbrechen“', async () => {
    const { wrapper, savePreferences } = await setup()
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    await wrapper.get('.settings-confirm').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    await deadline()
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(instance(wrapper, 'claude').get<HTMLInputElement>('input').element.checked).toBe(true)
    expect(savePreferences).not.toHaveBeenCalled()
  })

  it('wieder anhaken schließt die Rückfrage; andere Änderungen schreiben danach wieder', async () => {
    const { wrapper, savePreferences } = await setup()
    await row(wrapper, 'remember').get('input').setValue(true)
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    await deadline()
    expect(savePreferences).not.toHaveBeenCalled()
    await instance(wrapper, 'claude').get('input').setValue(true)
    await deadline()
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ remember: true, disabled: [], confirm: false })
    )
  })

  it('ohne andere Änderung: wieder anhaken schließt die Rückfrage und schreibt nichts', async () => {
    const { wrapper, savePreferences } = await setup()
    await instance(wrapper, 'claude').get('input').setValue(false)
    await flushPromises()
    await instance(wrapper, 'claude').get('input').setValue(true)
    await deadline()
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(savePreferences).not.toHaveBeenCalled()
  })

  it('meldet der Hauptprozess confirm-disable, folgt dieselbe Rückfrage; Bestätigen schreibt mit confirm', async () => {
    const { wrapper, savePreferences } = await setup({ replies: [{ reason: 'confirm-disable' }] })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    expect(wrapper.find('.settings-confirm').exists()).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('.settings-confirm button.cancel').element)
    await wrapper.get('.settings-confirm button.confirm').trigger('click')
    await flushPromises()
    expect(savePreferences).toHaveBeenLastCalledWith(expect.objectContaining({ confirm: true }))
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
  })
})
