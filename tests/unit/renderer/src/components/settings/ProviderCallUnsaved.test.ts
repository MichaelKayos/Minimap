/**
 * Gescheitertes Zurücksetzen steht als Wort an seiner Stelle, und die Vorschau zeigt immer das gewählte Profil
 * (cli-aufrufe/50): je Zeile, je Profil, alle Profile, je Anbieter und beim Programm, ob der Hauptprozess `unsaved`
 * meldet oder die Verbindung abbricht.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import ProviderCallSection from '@src/renderer/src/components/settings/ProviderCallSection.vue'
import { useCliCallsStore } from '@src/renderer/src/stores/cli-calls'
import { fakeCallsMain } from './provider-call.testutil'

const UNSAVED = 'Nicht gespeichert'
const changed: Record<string, PathOverrides> = {
  'claude.chat': { profiles: { workspace: { 'permission-mode': { value: 'auto' } } } }
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function section(initial: Record<string, PathOverrides> = changed) {
  const world = fakeCallsMain(initial)
  const result = mountWithApp(ProviderCallSection, { api: world.api })
  mounted = result.wrapper
  await flushPromises()
  return { ...result, paths: world.paths }
}

const failures = [
  ['unsaved', () => ({ reason: 'unsaved' as const })],
  [
    'eine Ausnahme',
    () => {
      throw new Error('weg')
    }
  ]
] as const

describe.each(failures)('Zurücksetzen scheitert mit: %s', (_name, answer) => {
  it.each([
    [
      'einer Zeile',
      '[data-profile="workspace"] [data-entry="permission-mode"]:not([data-shell]) .call-profile-control > button:last-child',
      '[data-profile="workspace"] [data-entry="permission-mode"]:not([data-shell])'
    ],
    ['eines Profils', '[data-profile="workspace"] [data-action=reset-profile]', '[data-profile="workspace"] > summary'],
    ['aller Profile', '[data-action=reset-profiles]', '[data-setting=call-profiles]'],
    ['eines Anbieters', '.call-reset-all', '.call-head']
  ])('%s: „Nicht gespeichert“ steht dort, danach geht es wieder', async (_what, button, place) => {
    const { wrapper, api } = await section()
    const word = () => wrapper.get(place).find('.state.error')
    expect(word().exists()).toBe(false)
    api.answer(contract.cliCalls.resetOverride, answer)
    await wrapper.get(button).trigger('click')
    await flushPromises()
    expect(word().text()).toBe(UNSAVED)
    expect(word().attributes('role')).toBe('status')
    // Der Wert bleibt geändert; nichts täuscht ein Zurücksetzen vor.
    expect(wrapper.get('[data-profile="workspace"]').attributes('data-state')).toBe('changed')
    api.answer(contract.cliCalls.resetOverride, () => ({ saved: true }))
    await wrapper.get(button).trigger('click')
    await flushPromises()
    expect(word().exists()).toBe(false)
  })
})

describe('Ein gelungenes Schreiben für alle nimmt das Wort der Zeilen weg', () => {
  const unsaved = () => ({ reason: 'unsaved' as const })
  const SAFE_MODE = '[data-setting=call-safe-mode]'
  const SOURCES = '[data-setting=call-setting-sources]'
  const MODE = '[data-profile="workspace"] [data-entry="permission-mode"]:not([data-shell])'

  /** Zeilen der Werte und Profile, deren Schreiben scheiterte; danach antwortet der Hauptprozess wieder. */
  async function failedRows(...rows: string[]) {
    const world = fakeCallsMain(changed)
    const write = world.api.cliCalls.setOverride.getMockImplementation()!
    const reset = world.api.cliCalls.resetOverride.getMockImplementation()!
    const result = mountWithApp(ProviderCallSection, { api: world.api })
    mounted = result.wrapper
    await flushPromises()
    const { wrapper } = result
    const word = (row: string) => wrapper.get(row).find('.state.error').exists()
    world.api.cliCalls.setOverride.mockImplementation(async () => unsaved())
    world.api.cliCalls.resetOverride.mockImplementation(async () => unsaved())
    for (const row of rows) {
      const input = wrapper.get(row).find('input, select')
      await input.trigger('change')
      await flushPromises()
      expect(word(row), row).toBe(true)
    }
    const recover = () => {
      world.api.cliCalls.setOverride.mockImplementation(write)
      world.api.cliCalls.resetOverride.mockImplementation(reset)
    }
    return { wrapper, word, recover }
  }

  it('„Alle zurücksetzen“: an Werten und Profilen', async () => {
    const { wrapper, word, recover } = await failedRows(SOURCES, MODE)
    await wrapper.get('.call-reset-all').trigger('click')
    await flushPromises()
    // Auch „Alle zurücksetzen“ scheiterte: Die Wörter bleiben.
    expect([word(SOURCES), word(MODE)]).toEqual([true, true])
    recover()
    await wrapper.get('.call-reset-all').trigger('click')
    await flushPromises()
    expect([word(SOURCES), word(MODE)]).toEqual([false, false])
  })

  it('der Schalter „abgesicherter Modus“: nur an seiner Zeile', async () => {
    const { word, recover } = await failedRows(SAFE_MODE, SOURCES, MODE)
    recover()
    expect(await useCliCallsStore().setClaudeSafeMode(true)).toEqual({ saved: true })
    await flushPromises()
    expect([word(SAFE_MODE), word(SOURCES), word(MODE)]).toEqual([false, true, true])
  })

  it('am Profil, sobald eine seiner Zeilen zurückgesetzt ist', async () => {
    const { wrapper, recover } = await failedRows()
    const head = () => wrapper.get('[data-profile="workspace"] > summary')
    await head().get('[data-action=reset-profile]').trigger('click')
    await wrapper.get('[data-action=reset-profiles]').trigger('click')
    await flushPromises()
    expect(head().find('.state.error').exists()).toBe(true)
    recover()
    await wrapper.get(MODE + ' .call-profile-control > button:last-child').trigger('click')
    await flushPromises()
    expect(head().find('.state.error').exists()).toBe(false)
    // Auch eine neue Änderung bringt das alte Wort nicht zurück.
    const select = wrapper.get(MODE).get<HTMLSelectElement>('select')
    await select.setValue('auto')
    await flushPromises()
    expect(wrapper.find('[data-action=reset-profile]').exists()).toBe(true)
    expect(wrapper.findAll('.state.error')).toHaveLength(0)
  })
})

it('das Wort am Anbieter bleibt nicht beim nächsten Anbieter stehen', async () => {
  const { wrapper, api } = await section()
  api.answer(contract.cliCalls.resetOverride, () => ({ reason: 'unsaved' }))
  await wrapper.get('.call-reset-all').trigger('click')
  await flushPromises()
  expect(wrapper.get('.call-head').text()).toContain(UNSAVED)
  await wrapper.get('button[data-provider=codex]').trigger('click')
  await flushPromises()
  expect(wrapper.get('.call-head').text()).not.toContain(UNSAVED)
})

it('bricht die Verbindung beim Wählen eines Programms ab, steht „Nicht gespeichert“ beim Programm', async () => {
  const { wrapper, api } = await section({})
  api.answer(contract.cliCalls.program, () => {
    throw new Error('weg')
  })
  await wrapper.get('[data-setting=call-program] button').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-setting=call-program] .state.error').text()).toBe(UNSAVED)
})

it('eine späte Antwort für das vorige Profil ersetzt die Vorschau nicht', async () => {
  const { wrapper, api } = await section({})
  const reply = api.cliCalls.preview.getMockImplementation()!
  const held: (() => void)[] = []
  api.cliCalls.preview.mockImplementation(async (input) => {
    if (input.profile === 'workspace') await new Promise<void>((resolve) => held.push(resolve))
    return reply(input)
  })
  const select = wrapper.get<HTMLSelectElement>('select[name=call-profile]')
  await select.setValue('workspace')
  await select.setValue('full')
  await flushPromises()
  expect(wrapper.get('.call-line').text()).toContain('--permission-mode bypassPermissions')
  held.forEach((release) => release())
  await flushPromises()
  expect(wrapper.get('.call-line').text()).toContain('--permission-mode bypassPermissions')
})
