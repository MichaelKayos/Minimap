/**
 * Prüfspalte ohne Design-Studio (erweiterungen/36, Kriterium 5): Ohne Anbieter von `visual-check` gibt es keinen
 * Bildvergleich (`available` aus, `unavailable`), die Wiederholprüfung im Prüftab steht `unavailable`, und der Kern
 * fragt weder `studio-check.show` noch `studio.resolve-source`. Mit dem Studio ist der Anbieter da, ohne Neustart.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { studio } from '@src/shared/contract/studio'
import { studioCheck } from '@src/shared/contract/studio-check'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { useRepeatChecks } from '@src/renderer/src/composables/use-repeat-checks'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { useVisualReviewStore } from '@src/renderer/src/stores/visual-review'
import { ticket } from '@tests/unit/builders'
import { fakeApi } from '../../../api-module'

const item = ticket({
  hash: 'ticket',
  sessions: ['review'],
  criteria: [{ checked: true, label: 'Öffnen', plan: readCheckPlan('standard · Dialog · studio')! }]
})
const selection = { worktree: '/worktree', head: 'a'.repeat(40) }

function world() {
  const api = fakeApi()
  const show = vi.fn(() => null)
  const resolve = vi.fn(() => ({ reason: 'gone' as const }))
  api.answer(studioCheck.show, show)
  api.answer(studio.resolveSource, resolve)
  setActivePinia(createPinia())
  providePluginSlots()
  return { show, resolve }
}

beforeEach(() => vi.clearAllMocks())

describe('Prüfspalte über visual-check (erweiterungen/36)', () => {
  it('ohne Studio: kein Bildvergleich, unavailable, kein Aufruf des Studios', async () => {
    const { show, resolve } = world()
    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    const review = useVisualReviewStore()
    expect(review.available).toBe(false)
    await review.begin(item, 0, selection)
    expect(review.issue).toBe('unavailable')
    const repeats = useRepeatChecks({ ticket: item }, { details: ref(), selected: ref() } as never)
    await repeats.open(0)
    expect(repeats.errors.get(0)).toBe('unavailable')
    expect(show).not.toHaveBeenCalled()
    expect(resolve).not.toHaveBeenCalled()
  })

  it('mit Studio fragt die Prüfspalte seinen Prüftab; abgeschaltet ohne Neustart nicht mehr', async () => {
    const { show } = world()
    const review = useVisualReviewStore()
    expect(review.available).toBe(true)
    await review.begin(item, 0, selection)
    expect(review.issue).toBe('denied')
    expect(show).toHaveBeenCalledTimes(1)
    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    expect(review.available).toBe(false)
  })
})
