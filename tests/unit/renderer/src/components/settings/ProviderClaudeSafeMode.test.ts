import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import { previewCall } from '@src/shared/cli-calls/preview'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import ProviderClaudeSafeMode from '@src/renderer/src/components/settings/ProviderClaudeSafeMode.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Ein Hauptprozess mit den Abweichungen je Weg im Speicher, wie `createCliCallOverrides` sie liefert. */
function withOverrides(initial: Record<string, PathOverrides> = {}) {
  const paths = { ...initial }
  const api = createFakeApi()
  api.answer(contract.cliCalls.preview, ({ path }) => {
    const overrides = paths[path] ?? {}
    const preview = previewCall(path as 'claude.chat', overrides)
    if ('reason' in preview) return preview
    return { preview, overrides: JSON.parse(JSON.stringify(overrides)), profiles: [], variables: [] }
  })
  api.answer(contract.cliCalls.setOverride, ({ path, change }) => {
    if (change.part === 'entry') paths[path] = { entries: { ...paths[path]?.entries, [change.entry]: change.value } }
    return { saved: true }
  })
  api.answer(contract.cliCalls.resetOverride, (target) => {
    if (target.scope === 'entry') delete paths[target.path]
    return { saved: true }
  })
  return { api, paths }
}

async function row(initial: Record<string, PathOverrides> = {}, language: 'de' | 'en' = 'de') {
  const world = withOverrides(initial)
  const result = mountWithApp(ProviderClaudeSafeMode, { language, api: world.api })
  mounted = result.wrapper
  await flushPromises()
  return { ...result, paths: world.paths }
}

describe('Anbieter › Vorgaben: abgesicherter Modus von Claude Code (agenten-zugriff/11, cli-aufrufe/08)', () => {
  it('ist aus, nennt die Folge in einem Satz und setzt safe-mode für Chat, Prüfung, Proben und Kontingent', async () => {
    const { wrapper, api, paths } = await row()
    const root = wrapper.get('[data-setting=claude-safe-mode]')
    expect(root.text()).toContain('Claude Code im abgesicherten Modus starten')
    expect(root.get('.settings-row-note').text()).toBe(
      'Claude-Sessions in Minimap starten dann ohne MCP-Server, also ohne minimap: keine Ansicht, kein Blick.'
    )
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
    expect(api.settings.set).not.toHaveBeenCalled()
    await box.setValue(false)
    await flushPromises()
    expect(paths).toEqual({})
    expect(box.element.checked).toBe(false)
  })

  it('zeigt „Nicht gespeichert“, wenn einer der vier Wege nicht gespeichert wird, und schreibt die übrigen', async () => {
    const { wrapper, api, paths } = await row()
    api.answer(contract.cliCalls.setOverride, ({ path, change }) => {
      if (path === 'claude.probe') return { reason: 'unsaved' }
      if (change.part === 'entry') paths[path] = { entries: { [change.entry]: change.value } }
      return { saved: true }
    })
    expect(wrapper.find('[role=status]').exists()).toBe(false)
    await wrapper.get<HTMLInputElement>('input[type=checkbox]').setValue(true)
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe('Nicht gespeichert')
    expect(Object.keys(paths)).toEqual(['claude.chat', 'claude.sealed-review', 'claude.quota'])
    await wrapper.get<HTMLInputElement>('input[type=checkbox]').setValue(false)
    await flushPromises()
    expect(wrapper.find('[role=status]').exists()).toBe(false)
  })

  it('folgt cli-calls.json und spricht Englisch', async () => {
    const { wrapper, api, paths } = await row({ 'claude.chat': { entries: { 'safe-mode': 'present' } } }, 'en')
    expect(wrapper.get<HTMLInputElement>('input[type=checkbox]').element.checked).toBe(true)
    expect(wrapper.text()).toContain('Start Claude Code in safe mode')
    expect(wrapper.get('.settings-row-note').text()).toBe(
      'Claude sessions in Minimap then start without MCP servers, so without minimap: no view, no glance.'
    )
    delete paths['claude.chat']
    api.emit('cliCalls.changed', { paths: ['claude.chat'] })
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[type=checkbox]').element.checked).toBe(false)
  })
})
