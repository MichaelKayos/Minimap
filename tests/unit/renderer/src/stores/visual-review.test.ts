import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { it, expect, vi } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { git } from '@src/shared/contract/git'
import { studio } from '@src/shared/contract/studio'
import { withOpenLines } from '@src/renderer/src/composables/use-ticket-changes'
import StudioComparison from '@src/renderer/src/components/browser/StudioComparison.vue'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { studioCheck } from '@src/shared/contract/studio-check'
import { emptyGuest } from '@src/shared/browser'
import { ticket } from '@tests/unit/builders'
import { fakeApi } from '../../../api-module'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useVisualReviewStore } from '@src/renderer/src/stores/visual-review'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import * as visual from '@src/renderer/src/workflow/visual-review'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { providePluginSlots } from '@src/renderer/src/plugins'

it('wechselt vom bestätigten Entwurf zum Prüftab und vom markierten Bereich zum selben Kriterium zurück', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  // Den Prüftab bietet das Design-Studio über `visual-check` an (erweiterungen/36).
  providePluginSlots()
  const tabs = useBrowserTabsStore()
  const marking = useBrowserMarkingStore()
  const review = useVisualReviewStore()
  const home = vi.spyOn(useWorkflowNavigationStore(), 'openReview').mockImplementation(() => {})
  const head = 'a'.repeat(40)
  const item = ticket({
    hash: 'ticket',
    sessions: ['review'],
    criteria: [{ checked: true, label: 'Öffnen', plan: readCheckPlan('standard · Dialog · studio')! }]
  })
  const assignment = {
    format: 1 as const,
    hash: item.hash,
    path: item.path,
    title: 'Test',
    startedAt: 1,
    commit: head,
    criteria: ['Öffnen'],
    description: '',
    sections: [],
    sources: []
  }
  const api = fakeApi()
  const details = {
    ok: true as const,
    head,
    locked: false,
    commits: [],
    files: [],
    fileCount: 0,
    ahead: 1,
    behind: 0,
    uncommitted: [{ path: 'app.html', change: 'modified' as const, staging: 'unstaged' as const, from: null }]
  }
  const worktree = '/worktree'
  let stamp = 'a'.repeat(64)
  let root = worktree
  api.answer(git.worktreeDetails, () => details)
  api.answer(git.reviewDiff, () => ({ stamp, binary: false, hunks: [] }))
  const fingerprint = (await withOpenLines(worktree, details, () => true))!.fingerprint!
  const selection = { worktree, head, fingerprint }
  api.answer(studio.resolveSource, () => ({ kind: 'file', where: 'session', root, path: 'app.html' }))
  api.answer(browser.navigate, () => ({ documentEpoch: 1 }))
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.save, () => true)
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(workflow.reviewDesign, () => ({ path: 'design.html', hash: 'original' }))
  api.answer(workflow.assignment, () => ({ original: assignment, current: assignment }))
  api.answer(studioCheck.show, () => ({
    session: 'review',
    tabId: 'check',
    state: 'active',
    scope: 'observe',
    expiresAt: Date.now() + 10000
  }))
  tabs.tabs = [
    {
      id: 'check',
      prototypeId: 'pr-01m9fh5nt0garhjtdh',
      source: { kind: 'file', path: 'app.html' },
      opened: true,
      check: true,
      viewport: { preset: 'desktop' }
    }
  ]
  const decode = vi
    .spyOn(visual, 'decodeFrame')
    .mockImplementation(async (stamp) => ({ stamp, width: 2, height: 1, x: 0, y: 0, pixels: new Uint8ClampedArray(8) }))
  async function capture(stamp: string) {
    const id = tabs.activeId!
    tabs.tabs = tabs.tabs.map((tab) => ({ ...tab, guest: { ...emptyGuest(tab.id), documentEpoch: 1 } }))
    tabs.setMode('area')
    marking.setSeen({
      image: stamp,
      tabId: id,
      viewport: { width: 2, height: 1 },
      scroll: { x: 0, y: 0 },
      documentEpoch: 1
    })
    await nextTick()
    marking.setArea({ x: 1, y: 2, width: 30, height: 40 })
    await review.take()
  }
  try {
    root = '/other'
    await review.begin(item, 0, selection)
    expect(review.target).toBeUndefined()
    root = worktree
    await review.begin(item, 0, selection)
    expect(tabs.active?.source).toEqual({ kind: 'file', path: 'design.html' })
    await capture('one')
    expect(tabs.activeId).toBe('check')
    stamp = 'b'.repeat(64)
    await capture('two')
    expect(review.pair).toBeUndefined()
    expect(review.issue).toBe('stale')
    stamp = 'a'.repeat(64)
    await capture('two')
    expect(review.pair?.anchor).toMatchObject({ key: expect.stringContaining(fingerprint) })
    expect(review.pair?.anchor).toMatchObject({ kind: 'region', key: expect.stringContaining('1,2,30,40') })
    expect(review.pair?.changed).toBe(0)
    const { wrapper } = mountWithApp(StudioComparison, { pinia, api, attach: true })
    const modes = wrapper.findAll('button[aria-pressed]')
    await modes[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(modes[1]!.element)
    expect(wrapper.find('input[type=range]').exists()).toBe(true)
    await modes[1]!.trigger('keydown', { key: 'ArrowRight' })
    expect(modes[2]!.attributes('aria-pressed')).toBe('true')
    await modes[2]!.trigger('keydown', { key: 'Escape' })
    wrapper.unmount()
    expect(home).toHaveBeenCalledWith(item.path)
    expect(review.focus).toBe(item.path)
    expect(api.workflow.decide).not.toHaveBeenCalled()
  } finally {
    decode.mockRestore()
    home.mockRestore()
  }
})
