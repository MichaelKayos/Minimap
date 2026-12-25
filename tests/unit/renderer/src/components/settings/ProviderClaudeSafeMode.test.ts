import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { safeModeState, withSafeMode } from '@src/shared/cli-calls/safe-mode'
import type { StoredPaths } from '@src/shared/cli-calls/stored'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import ProviderClaudeSafeMode from '@src/renderer/src/components/settings/ProviderClaudeSafeMode.vue'
import { fakeCallsMain } from './provider-call.testutil'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function row(initial: Record<string, PathOverrides> = {}, language: 'de' | 'en' = 'de') {
  const world = fakeCallsMain(initial)
  const result = mountWithApp(ProviderClaudeSafeMode, { language, api: world.api })
  mounted = result.wrapper
  await flushPromises()
  return { ...result, paths: world.paths }
}

describe('Anbieter › Vorgaben: abgesicherter Modus von Claude Code (agenten-zugriff/11, cli-aufrufe/08)', () => {
  it('ist aus, ohne Satz zu Folgen (minimap bleibt, agenten-zugriff/27), und setzt safe-mode für Chat, Prüfung, Proben und Kontingent', async () => {
    const { wrapper, api, paths } = await row()
    const root = wrapper.get('[data-setting=claude-safe-mode]')
    expect(root.text()).toContain('Claude Code im abgesicherten Modus starten')
    expect(root.find('.settings-row-note').exists()).toBe(false)
    const box = wrapper.get<HTMLInputElement>('input[type=checkbox]')
    expect(box.element.checked).toBe(false)
    await box.setValue(true)
    await flushPromises()
    expect(paths).toEqual({
      'claude.chat': { entries: { 'safe-mode': 'present' } },
      'claude.sealed-review': { entries: { 'safe-mode': 'present' } },
      'claude.probe': { entries: { 'safe-mode': 'present' } },
      'claude.quota': { entries: { 'safe-mode': 'present' } }
    })
    // Ein Schreiben im Hauptprozess für alle Wege (cli-aufrufe/55).
    expect(api.cliCalls.setOverride.mock.calls).toEqual([[{ scope: 'safe-mode', on: true }]])
    expect(api.settings.set).not.toHaveBeenCalled()
    await box.setValue(false)
    await flushPromises()
    expect(safeModeState(paths as StoredPaths)).toBe('off')
    expect(box.element.checked).toBe(false)
  })

  it('zeigt „Nicht gespeichert“ und den alten Stand, wenn das Schreiben scheitert oder abbricht', async () => {
    const { wrapper, api } = await row()
    const box = wrapper.get<HTMLInputElement>('input[type=checkbox]')
    expect(wrapper.find('[role=status]').exists()).toBe(false)
    api.cliCalls.setOverride.mockResolvedValueOnce({ reason: 'unsaved' })
    await box.setValue(true)
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe('Nicht gespeichert')
    expect(box.element.checked).toBe(false)
    api.cliCalls.setOverride.mockRejectedValueOnce(new Error('weg'))
    await box.setValue(true)
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe('Nicht gespeichert')
    await box.setValue(true)
    await flushPromises()
    expect(wrapper.find('[role=status]').exists()).toBe(false)
    expect(box.element.checked).toBe(true)
  })

  it.each([
    ['de', 'teils an'],
    ['en', 'partly on']
  ] as const)(
    'zeigt einen gemischten Stand unbestimmt und als Wort (%s); ein Klick setzt alle',
    async (language, word) => {
      const { wrapper, paths } = await row({ 'claude.probe': { entries: { 'safe-mode': 'present' } } }, language)
      const box = wrapper.get<HTMLInputElement>('input[type=checkbox]')
      expect(box.element.indeterminate).toBe(true)
      expect(box.element.checked).toBe(false)
      expect(wrapper.get('[role=status]').text()).toBe(word)
      await box.setValue(true)
      await flushPromises()
      expect(safeModeState(paths as StoredPaths)).toBe('on')
      expect(box.element.indeterminate).toBe(false)
      expect(box.element.checked).toBe(true)
      expect(wrapper.find('[role=status]').exists()).toBe(false)
    }
  )

  it('folgt cli-calls.json und spricht Englisch', async () => {
    const { wrapper, api, paths } = await row(withSafeMode({}, true), 'en')
    expect(wrapper.get<HTMLInputElement>('input[type=checkbox]').element.checked).toBe(true)
    expect(wrapper.text()).toContain('Start Claude Code in safe mode')
    Object.assign(paths, withSafeMode({}, false))
    api.emit('cliCalls.changed', { paths: ['claude.chat'] })
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[type=checkbox]').element.checked).toBe(false)
  })
})
