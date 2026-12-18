/**
 * Jedes Fenster eines Ordners schließt vor dem Abschalten einer Kern-Erweiterung ihre Felder ab (erweiterungen/08,
 * Entscheidung des Nutzers): wie beim Schließen einer geänderten Datei, und antwortet dem Hauptprozess.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useAnswerPluginLeaving } from '@src/renderer/src/plugins/leaving'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useViewStore } from '@src/renderer/src/stores/view'

vi.mock('@src/shared/plugins', async () => {
  const { definePlugin } = await import('@src/shared/plugins/define')
  const probe = definePlugin({
    id: 'probe',
    contract: {},
    messages: { de: {}, en: {} },
    settings: {},
    menuCommands: {},
    pages: {},
    paneKinds: { probe: { files: ['.probe'] } }
  })
  return { corePlugins: [probe] }
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

/** Ein Feld mit `a.probe`, dessen Ansicht Ungespeichertes hat und wie eine geänderte Datei fragt. */
async function unsavedPane(decision: { save?: () => Promise<boolean> } | undefined) {
  const view = useViewStore()
  await view.navigate({ type: 'show', content: { kind: 'file', path: 'a.probe' } })
  const prepare = vi.fn(async () => decision)
  useLeaveGuardsStore().registerLeaveGuard(
    view.panes[0]!.id,
    async () => true,
    () => true,
    prepare
  )
  return prepare
}

/** Hört im eigenen Bereich, wie im Setup der Umgebung; der Hauptprozess fragt nach `probe`. */
function ask(requestId = 7) {
  const scope = effectScope()
  scope.run(() => useAnswerPluginLeaving())
  api.emit('app.pluginLeaving', { requestId, plugin: 'probe' })
  return scope
}

describe('Felder vor dem Abschalten abschließen (erweiterungen/08)', () => {
  it('ohne Felder ihrer Inhaltsarten antwortet das Fenster sofort mit Ja', async () => {
    const scope = ask()
    await vi.waitFor(() => expect(api.app.answerPluginLeaving).toHaveBeenCalledWith({ requestId: 7, allowed: true }))
    expect(api.app.focusWindow).not.toHaveBeenCalled()
    scope.stop()
  })

  it('mit Ungespeichertem kommt das Fenster nach vorn und fragt; „Abbrechen“ antwortet Nein', async () => {
    const prepare = await unsavedPane(undefined)
    const scope = ask()
    await vi.waitFor(() => expect(api.app.answerPluginLeaving).toHaveBeenCalledWith({ requestId: 7, allowed: false }))
    expect(prepare).toHaveBeenCalledOnce()
    expect(api.app.focusWindow).toHaveBeenCalled()
    scope.stop()
  })

  it('nach „Speichern“ wird gespeichert, dann antwortet es Ja', async () => {
    const save = vi.fn(async () => true)
    await unsavedPane({ save })
    const scope = ask(8)
    await vi.waitFor(() => expect(api.app.answerPluginLeaving).toHaveBeenCalledWith({ requestId: 8, allowed: true }))
    expect(save).toHaveBeenCalledOnce()
    scope.stop()
  })

  it('mit dem Bereich endet das Zuhören', () => {
    ask().stop()
    expect(api.listeners('app.pluginLeaving')).toBe(0)
  })
})
