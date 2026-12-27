import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { harnessDetails } from '@src/shared/contract/harness-details'
import { terminalTurns } from '@src/shared/harness/turns'
import { defaultPolicy } from '@src/shared/sessions/log-policy'
import JournalSearch from '@src/renderer/src/components/harness-details/JournalSearch.vue'
import JournalStorage from '@src/renderer/src/components/harness-details/JournalStorage.vue'
import HarnessPage from '@src/renderer/src/components/harness-details/HarnessPage.vue'
import { useInvestigation } from '@src/renderer/src/composables/use-investigation'
import { useViewStore } from '@src/renderer/src/stores/view'

it('übernimmt Suchtext und Dateipfad getrennt und wechselt zurück zum Sessionverlauf', async () => {
  const api = createFakeApi()
  const lookup = vi.fn(() => ({ hits: [], total: 0 }))
  api.answer(harnessDetails.search, lookup)
  api.answer(harnessDetails.turns, () => ({ rows: [], detail: null, more: false }))
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  const navigation = useInvestigation()
  vi.spyOn(useViewStore(), 'navigatePluginPage').mockResolvedValue(true)
  await navigation.open('harnessDetails', 'src/main.ts', 'file')
  await flushPromises()
  expect(lookup).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'src/main.ts', text: '' }))
  await navigation.open('harnessDetails', 'needle', 'search')
  await flushPromises()
  expect(lookup).toHaveBeenLastCalledWith(expect.objectContaining({ path: '', text: 'needle' }))
  await navigation.open('harnessDetails', 's')
  await flushPromises()
  expect(wrapper.find('.journal').exists()).toBe(false)
  wrapper.unmount()
})

it.each(['input', 'output', 'diff'] as const)(
  'öffnet einen Treffer in %s verdeckt und erhält Suche und Position',
  async (section) => {
    const api = createFakeApi()
    const turn = terminalTurns('s', 'demo', [
      { kind: 'message', role: 'user', text: 'privat' },
      { kind: 'message', role: 'assistant', text: 'privat' }
    ])[0]!
    turn.changes = [
      { sequence: 1, verified: true, patch: '+ privat', path: 'src/hidden.ts', added: 1, removed: 0, clipped: false }
    ]
    const hit = {
      session: 's',
      ordinal: 1,
      key: turn.key,
      at: 1,
      section,
      path: 'src/hidden.ts',
      sequence: 1,
      verified: true
    }
    api.answer(harnessDetails.search, () => ({ hits: [hit], total: 1 }))
    api.answer(harnessDetails.turns, () => ({ rows: [turn], detail: turn, more: false }))
    const { wrapper } = mountWithApp(JournalSearch, {
      api,
      language: 'en',
      props: { initial: 'needle', file: '', session: '' }
    })
    await flushPromises()
    expect(wrapper.text()).not.toContain('hidden.ts')
    const list = wrapper.get('.journal-list').element
    list.scrollTop = 92
    await wrapper.get('.hit-row').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('privat')
    const main = wrapper.get('.match')
    expect(main.text()).toContain('Frozen')
    if (section !== 'diff') expect(main.get('.flow [aria-pressed=true]').text().toLowerCase()).toContain(section)
    const reveal = main.findAll('button').find((b) => /Show content|Reveal text/.test(b.text()))!
    await reveal.trigger('click')
    expect(main.text()).toContain('privat')
    await main.get('button').trigger('click')
    await flushPromises()
    expect(list.scrollTop).toBe(92)
    expect(wrapper.get<HTMLInputElement>('input[type=search]').element.value).toBe('needle')
    await wrapper.get('input[type=search]').setValue('next')
    expect(wrapper.find('.hit-row').exists()).toBe(false)
    expect(wrapper.find('.match').exists()).toBe(false)
    wrapper.unmount()
  }
)
it('zeigt den Löschumfang vor dem Schreiben, verwirft den ersten Entwurf und meldet veraltete Daten', async () => {
  const api = createFakeApi()
  const save = vi.fn()
  api.answer(harnessDetails.storage, (input) => {
    if (input.confirm) {
      save(input)
      return { reason: 'stale' }
    }
    const selected = input.selected.length > 0
    const row = {
      session: 's',
      id: 's/1',
      sequence: 1,
      path: 'private.txt',
      bytes: 120,
      ordinal: 3,
      at: 100,
      cause: selected ? ('manual' as const) : null
    }
    return {
      value: {
        version: 'abc',
        policy: input.policy ?? defaultPolicy(),
        bytes: 120,
        release: selected ? 120 : 0,
        rows: [row]
      }
    }
  })
  const { wrapper } = mountWithApp(JournalStorage, { api, language: 'en' })
  const button = (name: string) => wrapper.findAll('button').find((b) => b.text().includes(name))!
  await flushPromises()
  expect(wrapper.text()).toContain('120')
  expect(wrapper.text()).not.toContain('private.txt')
  await wrapper.get('textarea').setValue('*.txt')
  await wrapper
    .findAll('input')
    .find((i) => i.attributes('placeholder'))!
    .setValue('Test.TXT')
  expect(wrapper.text()).toContain('Excluded')
  await wrapper.get('.storage-record input').setValue(true)
  await button('Review changes').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Diff data to delete')
  await button('Cancel').trigger('click')
  expect(save).not.toHaveBeenCalled()
  await button('Review changes').trigger('click')
  await flushPromises()
  await button('Delete 1 diff').trigger('click')
  await flushPromises()
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ confirm: 'abc', selected: ['s/1'] }))
  expect(wrapper.get('[role=alert]').text()).toContain('changed')
  wrapper.unmount()
})
