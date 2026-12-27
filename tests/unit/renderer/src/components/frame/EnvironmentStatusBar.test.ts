/**
 * Die Fußzeile einer Umgebung im abgesicherten Start (erweiterungen/12, Abnahme 06): ein leises Wort
 * „ohne Erweiterungen“, solange er gilt; sonst nichts davon.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import EnvironmentStatusBar from '@src/renderer/src/components/frame/EnvironmentStatusBar.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

async function bar(safeMode: boolean, language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  api.answer(contract.userExtensions.mode, () => ({ safeMode, announce: false }))
  const { wrapper } = mountWithApp(EnvironmentStatusBar, { api, language, props: { path: '/repo' } })
  await flushPromises()
  return wrapper
}

describe('Fußzeile im abgesicherten Start (erweiterungen/12)', () => {
  it('zeigt „ohne Erweiterungen“ als Wort, solange er gilt', async () => {
    const wrapper = await bar(true)
    expect(wrapper.get('[data-safe-mode]').text()).toBe('ohne Erweiterungen')
    wrapper.unmount()
    const english = await bar(true, 'en')
    expect(english.get('[data-safe-mode]').text()).toBe('without extensions')
    english.unmount()
  })

  it('ohne abgesicherten Start kein Wort', async () => {
    const wrapper = await bar(false)
    expect(wrapper.find('[data-safe-mode]').exists()).toBe(false)
    wrapper.unmount()
  })
})

it('trägt an einer Sandbox den Chip hinter dem Pfad, sonst nicht (sandbox-projekt/03)', () => {
  const mount = (sandbox?: true) => mountWithApp(EnvironmentStatusBar, { props: { path: '/repo', sandbox } }).wrapper
  const wrapper = mount(true)
  expect(wrapper.get('[title="/repo"] + .sandbox-chip').text()).toBe('Sandbox')
  wrapper.unmount()
  const plain = mount()
  expect(plain.find('.sandbox-chip').exists()).toBe(false)
  plain.unmount()
})

// Die Breiten selbst belegt die Live-Prüfung (agenten-zugriff/17); hier nur der Teil, den die Regel `.path` kürzt.
it('der Pfad steht als eigener Teil, der sich zuerst kürzt, ganz im Tooltip', async () => {
  const wrapper = await bar(false)
  expect(wrapper.get('.statusbar > .path').text()).toBe('/repo')
  expect(wrapper.get('.statusbar > .path').attributes('title')).toBe('/repo')
  wrapper.unmount()
})
