import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { targets } from '@src/shared/provider-settings'
import { reportError } from '@src/renderer/src/errors/report-error'
import { choose, deadline, row, setup, unmounted, useProviderTimers, type Wrapper } from './provider-defaults.testutil'

// Anbieter › Vorgaben (app-rahmen/86, Entscheidung 4): Andere Änderungen gehen bei offener Rückfrage nicht verloren.
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))
useProviderTimers()

const instance = (wrapper: Wrapper, id: string) => row(wrapper, `instance-${id}`)

async function uncheck(wrapper: Wrapper, id: string): Promise<void> {
  await instance(wrapper, id).get('input').setValue(false)
  await flushPromises()
}

describe('Anbieter › Vorgaben: Rückfrage zum Abschalten und andere Änderungen (Review)', () => {
  it('Installation abhaken, „Letzte Auswahl merken“ umschalten, verlassen: Die Auswahl ist geschrieben, nichts ist abgeschaltet', async () => {
    const { wrapper, savePreferences } = await setup()
    await uncheck(wrapper, 'claude')
    await row(wrapper, 'remember').get('input').setValue(true)
    await flushPromises()
    unmounted(wrapper)
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ remember: true, disabled: [], confirm: false })
    )
  })

  it('nur abgehakt und verlassen: nichts geschrieben', async () => {
    const { wrapper, savePreferences } = await setup()
    await uncheck(wrapper, 'claude')
    unmounted(wrapper)
    await flushPromises()
    expect(savePreferences).not.toHaveBeenCalled()
  })

  it('Standard-Anbieter ändern, vor der Frist abhaken, „Abbrechen“: Der Standard-Anbieter wird geschrieben', async () => {
    const { wrapper, savePreferences } = await setup()
    await choose(wrapper, 'default-provider', 'Codex · Chat')
    await uncheck(wrapper, 'claude')
    await wrapper.get('.settings-confirm button.cancel').trigger('click')
    await flushPromises()
    expect(instance(wrapper, 'claude').get<HTMLInputElement>('input').element.checked).toBe(true)
    await deadline()
    expect(savePreferences).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ primary: targets.chat, disabled: [], confirm: false })
    )
  })

  it('verlangte der Hauptprozess die Bestätigung, lädt „Abbrechen“ den gespeicherten Stand', async () => {
    const { wrapper, preferences, savePreferences } = await setup({ replies: [{ reason: 'confirm-disable' }] })
    await row(wrapper, 'remember').get('input').setValue(true)
    await deadline()
    await wrapper.get('.settings-confirm button.cancel').trigger('click')
    await deadline()
    expect(preferences).toHaveBeenCalledTimes(2)
    expect(savePreferences).toHaveBeenCalledOnce()
    expect(row(wrapper, 'remember').get<HTMLInputElement>('input').element.checked).toBe(false)
  })

  it('scheitert das Schreiben beim Verlassen, steht es einmal im Protokoll', async () => {
    const { wrapper } = await setup({ replies: [{ reason: 'stale' }] })
    await row(wrapper, 'remember').get('input').setValue(true)
    unmounted(wrapper)
    await flushPromises()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Anbieter-Einstellungen speichern', 'stale')
  })

  it('„Bestätigen“, dann verlassen, dann scheitert das Schreiben: ein Eintrag im Protokoll', async () => {
    const { wrapper, savePreferences } = await setup()
    let release: () => void = () => undefined
    savePreferences.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve({ reason: 'stale' as const })))
    )
    await uncheck(wrapper, 'claude')
    await wrapper.get('.settings-confirm button.confirm').trigger('click')
    unmounted(wrapper)
    await flushPromises()
    expect(reportError).not.toHaveBeenCalled()
    release()
    await flushPromises()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Anbieter-Einstellungen speichern', 'stale')
  })
})
