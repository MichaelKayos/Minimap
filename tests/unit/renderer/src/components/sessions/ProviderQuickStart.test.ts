import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ProviderQuickStart from '@src/renderer/src/components/sessions/ProviderQuickStart.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { de } from '@src/shared/i18n/de'
import { shell } from '@src/shared/contract/shell'
import { targets } from '@src/shared/provider-settings'

const preferences = {
  primary: targets.background,
  folder: targets.direct,
  last: null,
  remember: false,
  disabled: [],
  file: null,
  policy: null
}

/** Wählt „Codex“ im Schnellstart; die CLI startet nicht und nennt `reason`. */
async function refusedStart(reason: 'not-installed' | 'unavailable') {
  const { wrapper, api } = mountWithApp(ProviderQuickStart, {
    api: {
      providers: { preferences: async () => ({ value: preferences }), targets: async () => Object.values(targets) }
    }
  })
  api.providers.offer.mockResolvedValue({
    value: { target: targets.direct, state: 'ready', actions: ['start'], options: { profiles: [], models: [] } }
  })
  api.answer(shell.startAgent, () => ({ reason }))
  await wrapper.get('button.quick-arrow').trigger('click')
  await flushPromises()
  const codex = wrapper.findAll('.list button').find((button) => button.text() === de.providerSettings.direct)
  await codex?.trigger('click')
  await flushPromises()
  expect(api.shell.startAgent).toHaveBeenCalledOnce()
  wrapper.unmount()
}

describe('Schnellstart: der direkte Start scheitert (cli-aufrufe/53)', () => {
  it('meldet einen Grund mit eigenem Wort als Fehler und öffnet den Dialog', async () => {
    await refusedStart('not-installed')
    expect(useNoticesStore().items).toMatchObject([
      { tone: 'error', text: de.environment.pane.startFailed, detail: de.failures.refusals['not-installed'] }
    ])
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session', preset: { target: targets.direct } })
  })

  it('öffnet ohne eigenes Wort nur den Dialog', async () => {
    await refusedStart('unavailable')
    expect(useNoticesStore().items).toEqual([])
    expect(useDialogsStore().open?.kind).toBe('new-session')
  })
})
