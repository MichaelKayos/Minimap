/**
 * Die Wiederholprüfung im Prüftab über `visual-check` (erweiterungen/36, Kriterium 5): Ohne Anbieter (Studio aus) steht
 * sie `unavailable`, ohne Aufruf von `studio-check.show`. Mit dem Studio fragt sie dessen Freigabe frisch: Passt sie
 * nicht zur Session des Tickets, steht `denied`; passt sie und ist der Prüftab offen, zeigt das Studio ihn. Der Schalter
 * wirkt ohne Neustart.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { browser } from '@src/shared/contract/browser'
import { studioCheck } from '@src/shared/contract/studio-check'
import type { CheckTabState } from '@src/shared/studio/check-tab'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { useRepeatChecks } from '@src/renderer/src/composables/use-repeat-checks'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { ticket } from '@tests/unit/builders'
import { fakeApi } from '../../../api-module'

const item = ticket({
  hash: 'ticket',
  sessions: ['review'],
  criteria: [{ checked: true, label: 'Öffnen', plan: readCheckPlan('standard · Dialog · studio')! }]
})

/** Ein Fenster mit Studio; `approval` ist die Freigabe, die `studio-check.show` meldet. */
function world(approval: () => CheckTabState | null = () => null) {
  const api = fakeApi()
  const show = vi.fn(approval)
  api.answer(studioCheck.show, show)
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  setActivePinia(createPinia())
  providePluginSlots()
  const repeats = useRepeatChecks({ ticket: item }, { details: ref(), selected: ref() } as never)
  return { show, repeats }
}

const active = (tabId: string, session = 'review'): CheckTabState => ({
  session,
  tabId,
  scope: 'observe',
  state: 'active',
  expiresAt: Date.now() + 60_000
})

beforeEach(() => vi.clearAllMocks())

describe('Wiederholprüfung im Prüftab über visual-check (erweiterungen/36, Kriterium 5)', () => {
  it('ohne Anbieter unavailable und kein Aufruf des Studios', async () => {
    const { show, repeats } = world()
    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    await repeats.open(0)
    expect(repeats.errors.get(0)).toBe('unavailable')
    expect(show).not.toHaveBeenCalled()
  })

  it('mit Anbieter: Freigabe einer fremden Session ist denied', async () => {
    const { show, repeats } = world(() => active('tab-1', 'fremd'))
    await repeats.open(0)
    expect(show).toHaveBeenCalledTimes(1)
    expect(repeats.errors.get(0)).toBe('denied')
  })

  it('mit Anbieter und offenem Prüftab zeigt das Studio den Tab; abgeschaltet ohne Neustart unavailable', async () => {
    let tabId = ''
    const { show, repeats } = world(() => active(tabId))
    const tabs = useBrowserTabsStore()
    const opened = await tabs.openCheckTab({ kind: 'file', path: 'index.html' }, 'pr-01m9fh5nt0garhjtdh')
    if (typeof opened !== 'string') throw new Error('kein Prüftab')
    tabId = opened
    const activate = vi.spyOn(tabs, 'activate')
    await repeats.open(0)
    expect(repeats.errors.has(0)).toBe(false)
    expect(activate).toHaveBeenCalledWith(tabId)

    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    await repeats.open(0)
    expect(repeats.errors.get(0)).toBe('unavailable')
    expect(show).toHaveBeenCalledTimes(1)
  })
})
