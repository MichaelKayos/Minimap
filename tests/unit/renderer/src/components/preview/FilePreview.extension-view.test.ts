/**
 * Eine Datei in der Ansicht einer Nutzer-Erweiterung (erweiterungen/24, Kriterium 1) mit der Probe
 * `fixtures/erweiterungen/ansicht-probe/`: Ihr Bündel lädt erst, wenn das Feld `stand.count` öffnet; dann zeigt ihre
 * Ansicht Name und erste Zeile, gelesen über die API aus dem Kontextobjekt. Meldet sie `invalidAtStart`, steht ihr
 * Hinweis mit seiner Sprache über dem Quelltext. Bringt das Bündel die Ansicht nicht, zeigt das Feld Text, und die
 * Erweiterung steht als `load-failed`.
 */
import probe from '@fixtures/erweiterungen/ansicht-probe/extension.json'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '@tests/unit/api-module'
import { open, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

/** Die Probe läuft im Fenster; die Datei hat `first` als erste Zeile. */
async function withProbe(first: string, bundle: () => Promise<unknown>) {
  loadBundle.mockReset()
  loadBundle.mockImplementation(bundle)
  const api = fakeApi()
  api.answer(contract.userExtensions.list, () => [
    { id: 'ansicht-probe', place: 'user', state: { kind: 'ready' }, manifest: probe }
  ])
  api.answer(contract.extensionApi.settings, () => ({ app: {}, folder: {} }))
  api.answer(contract.extensionApi.active, () => ({ environment: '/nordlicht' as AbsolutePath }))
  api.answer(contract.extensionApi.readFile, () => ({ text: `${first}\nRest`, version: 'v1' }))
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useUserExtensionsStore()
  await store.load()
  return { api, pinia, store }
}

const fixtureBundle = () => import('@fixtures/erweiterungen/ansicht-probe/dist/renderer.js')

describe('Ansicht einer Nutzer-Erweiterung im Feld (erweiterungen/24)', () => {
  it('das Bündel lädt erst beim Öffnen; die Ansicht zeigt die Datei über das Kontextobjekt', async () => {
    const { api, pinia } = await withProbe('Stand 7', fixtureBundle)
    expect(loadBundle).not.toHaveBeenCalled()
    const { wrapper } = await open(text('Stand 7\nRest'), { path: 'stand.count', pinia, api })
    await vi.waitFor(() => expect(wrapper.find('.ansicht-probe').text()).toBe('stand.count: Stand 7'))
    expect(loadBundle).toHaveBeenCalledOnce()
    expect(wrapper.find('.ansicht-probe').isVisible()).toBe(true)
  })

  it('meldet sie invalidAtStart, steht ihr Hinweis mit lang über dem Quelltext', async () => {
    const { api, pinia } = await withProbe('ungueltig', fixtureBundle)
    const { wrapper } = await open(text('ungueltig\nRest'), { path: 'stand.count', pinia, api })
    const notice = await vi.waitFor(() => {
      const found = wrapper.findAll('.notice-banner').find((one) => one.text().includes('cannot be shown'))
      if (!found) throw new Error('kein Hinweis')
      return found
    })
    expect(notice.attributes('lang')).toBe('en')
    // Den Quelltext zeigt das Feld nur zum Lesen: Die Datei schreibt allein die Ansicht.
    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.find('.body').text()).toContain('ungueltig')
  })

  it('ohne Ansicht im Bündel: Text im Feld, die Erweiterung steht als load-failed', async () => {
    const { api, pinia, store } = await withProbe('Stand 7', async () => ({ default: {} }))
    const { wrapper } = await open(text('Stand 7\nRest'), { path: 'stand.count', pinia, api })
    await vi.waitFor(() => expect(store.failureOf('ansicht-probe')).toBe('load-failed'))
    expect(wrapper.find('.ansicht-probe').exists()).toBe(false)
    expect(wrapper.get('textarea').element.value).toContain('Stand 7')
  })
})
