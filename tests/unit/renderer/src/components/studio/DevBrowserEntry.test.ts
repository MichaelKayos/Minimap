// agent-driven-interactions/61: „Dev-Browser öffnen“ im Kopf einer Terminal-Session; im Interaktionsrahmen prüft es
// tests/unit/renderer/src/components/interactions/InteractionVersions.dev-browser.test.ts.
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import DevBrowserEntry from '@src/renderer/src/components/studio/DevBrowserEntry.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { browser } from '@src/shared/contract/browser'
import { studioDev } from '@src/shared/contract/studio-dev'
import type { ResultWay } from '@src/shared/studio/handoff'
import { emptyStudio, type StudioEntry } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const prototypeId = 'pr-01m9fht620fjwa6c2v'
const source = { kind: 'file' as const, path: 'docs/a.html' }
const entry = (owner: string): StudioEntry => ({
  kind: 'editable',
  file: `${prototypeId}.json`,
  version: 'v',
  openNotes: 0,
  session: sid(owner),
  id: prototypeId,
  name: 'Kunden',
  createdAt: '2026-12-12T09:00:00Z',
  source
})

function mountEntry(owner: string, parts: Parameters<typeof session>[0] = {}, via: ResultWay = { kind: 'tool' }) {
  const api = createFakeApi()
  api.answer(studioDev.target, () => ({ prototypeId, source, via }))
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  const mounted = mountWithApp(DevBrowserEntry, { api, props: { sessionId: sid('s1') } })
  useSessionsStore().sessions = [session({ id: 's1', ...parts })]
  useStudioStore().snapshot = { ...emptyStudio(), revision: 1, prototypes: [entry(owner)] }
  return { ...mounted, api }
}

it('bietet den Einstieg nur mit zugeordnetem Prototyp; ein Klick fragt das Ziel im Hauptprozess', async () => {
  const { wrapper, api } = mountEntry('s1')
  await flushPromises()
  await wrapper.get('[data-test="dev-browser-open"]').trigger('click')
  await flushPromises()
  expect(api.studioDev.target).toHaveBeenCalledWith({ session: sid('s1') })
  expect(useStudioStore().selected).toBe(prototypeId)
  expect(api.browser.openTab).toHaveBeenCalledWith(expect.objectContaining({ source, prototypeId }))
  expect(wrapper.find('[data-test="dev-browser-off"]').exists()).toBe(false)
})

it('ohne Prototyp dieser Session und in einer nativen Session fehlt er', async () => {
  const foreign = mountEntry('s2')
  await flushPromises()
  expect(foreign.wrapper.find('[data-test="dev-browser-open"]').exists()).toBe(false)
  const native = mountEntry('s1', { kind: 'native' })
  await flushPromises()
  expect(native.wrapper.find('[data-test="dev-browser-open"]').exists()).toBe(false)
})

it('ein Anbieter ohne Werkzeug zeigt den Grund als Wort, der Nutzer kann trotzdem öffnen', async () => {
  const { wrapper } = mountEntry('s1', { providerId: 'codex' })
  await flushPromises()
  expect(wrapper.get('[data-test="dev-browser-off"]').text()).toBe('für diesen Anbieter noch nicht')
  expect(wrapper.get('[data-test="dev-browser-open"]').attributes('disabled')).toBeUndefined()
})

it('nach dem Öffnen zeigt er, wenn die Session das Werkzeug nicht hat (nicht aus dem Studio gestartet)', async () => {
  const { wrapper } = mountEntry('s1', {}, { kind: 'file', reason: 'not-studio-started' })
  await flushPromises()
  expect(wrapper.find('[data-test="dev-browser-off"]').exists()).toBe(false)
  await wrapper.get('[data-test="dev-browser-open"]').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-test="dev-browser-off"]').text()).toBe('nicht aus dem Studio gestartet')
})

it('nach /bg (neue ID, replaces): Der Kopf der neuen Session findet den Prototyp der alten ID (A15)', async () => {
  const api = createFakeApi()
  api.answer(studioDev.target, () => ({ prototypeId, source, via: { kind: 'tool' as const } }))
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  const { wrapper } = mountWithApp(DevBrowserEntry, { api, props: { sessionId: sid('s2') } })
  useSessionsStore().sessions = [session({ id: 's2', replaces: ['s1'] })]
  useStudioStore().snapshot = { ...emptyStudio(), revision: 1, prototypes: [entry('s1')] }
  await flushPromises()
  await wrapper.get('[data-test="dev-browser-open"]').trigger('click')
  await flushPromises()
  expect(api.studioDev.target).toHaveBeenCalledWith({ session: sid('s2') })
})
