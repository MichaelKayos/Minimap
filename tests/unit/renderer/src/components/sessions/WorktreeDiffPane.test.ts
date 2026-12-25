import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeDiffPane from '@src/renderer/src/components/sessions/WorktreeDiffPane.vue'
import DiffBody from '@src/renderer/src/components/ui/DiffBody.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { git } from '@src/shared/contract/git'
import type { WorktreeDiff, WorktreeDiffReason, WorktreeDiffTarget } from '@src/shared/git/worktree-diff'
import { createFakeApi } from '@tests/unit/fake-api'
import { spokenText } from '@tests/unit/spoken-text'
import { mountWithApp } from '@tests/unit/mount'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const WORKTREE = '/repo.worktrees/karte'
const committed: WorktreeDiffTarget = { worktree: WORKTREE, comparison: { kind: 'branch' }, path: 'src/neu.ts' }
const open: WorktreeDiffTarget = { ...committed, comparison: { kind: 'uncommitted' } }

const inCommit: WorktreeDiffTarget = { ...committed, comparison: { kind: 'commit', hash: 'b'.repeat(40) } }

const diff = (changes: Partial<WorktreeDiff> = {}): WorktreeDiff => ({
  patch: '@@ -1,2 +1,2 @@\n eins\n-zwei\n+ZWEI\n',
  truncated: false,
  change: 'modified',
  from: null,
  lines: { added: 12, deleted: 3 },
  range: { base: 'main', tip: 'minimap/karte' },
  ...changes
})

let unmount: (() => void) | undefined
afterEach(() => unmount?.())

type Answer = WorktreeDiff | { reason: WorktreeDiffReason } | Error

async function mountPane(answer: () => Answer, target = committed) {
  const api = createFakeApi()
  api.answer(git.worktreeDiff, () => {
    const result = answer()
    if (result instanceof Error) throw result
    return 'reason' in result ? { ok: false, reason: result.reason } : { ok: true, ...result }
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' } as never
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  await viewOpen.showOverlay({ kind: 'worktreeDiff', target })
  const { wrapper } = mountWithApp(WorktreeDiffPane, {
    api,
    pinia,
    props: { pane: view.activePane!, target },
    stubs: { PaneActions: true }
  })
  unmount = () => wrapper.unmount()
  await flushPromises()
  const facts = () => wrapper.findAll('.fact').map((one) => one.text())
  return { wrapper, api, view, facts }
}

describe('WorktreeDiffPane: der Diff einer Datei (worktree-management/30)', () => {
  it('nennt Pfad, Art, Zeilen der Liste und Branch ← Basis, darunter Nummern alt und neu mit Zeichen', async () => {
    const { wrapper, facts } = await mountPane(() => diff())
    expect(wrapper.get('button.back').text().replace(/\s+/g, ' ')).toBe('◀ karte')
    expect(wrapper.get('h1').text()).toBe('src/neu.ts')
    expect(facts()).toEqual(['geändert', '+12 −3', 'minimap/karte ← main'])
    const cells = (row: string) =>
      wrapper
        .get(row)
        .findAll('td')
        .map((cell) => cell.text())
    expect(cells('tr.added')).toEqual(['', '2', '＋hinzugefügt', 'ZWEI'])
    expect(cells('tr.removed')).toEqual(['2', '', '−entfernt', 'zwei'])
  })

  it('der Rückweg steht in einer benannten Navigation (worktree-management/33)', async () => {
    const { wrapper } = await mountPane(() => diff())
    const trail = wrapper.get('header nav')
    expect(trail.attributes('aria-label')).toBe('Rückweg')
    expect(trail.findAll('button').map((one) => one.classes('back'))).toEqual([true])
  })

  it('Umbenennung `alt → neu`; ohne Branch der Commit kurz', async () => {
    const { wrapper, facts } = await mountPane(() =>
      diff({ change: 'renamed', from: 'src/alt.ts', range: { base: 'main', tip: 'f'.repeat(40) } })
    )
    expect(wrapper.get('h1 [aria-hidden="true"]').text()).toBe('→')
    expect(spokenText(wrapper.get('h1').element)).toBe('src/alt.ts nach src/neu.ts')
    expect(facts()).toEqual(['umbenannt', '+12 −3', 'ffffffff ← main'])
  })

  it('offen: „Offene Änderungen“ und gezählte Zeilen, gekürzt ohne falsche Zahl', async () => {
    const first = await mountPane(() => diff({ lines: null, range: null }), open)
    expect(first.facts()).toEqual(['geändert', '+1 −1', 'Offene Änderungen'])
    unmount?.()
    const cut = await mountPane(() => diff({ lines: null, range: null, truncated: true }), open)
    expect(cut.facts()).toEqual(['geändert', 'Offene Änderungen'])
    expect(cut.wrapper.text()).toMatch(/Gekürzt$/)
  })

  it('eine Binärdatei, ein Diff ohne Zeilen und jeder Grund als Wort', async () => {
    const binary = await mountPane(() => diff({ patch: 'Binary files a/x and b/x differ\n', lines: null }))
    expect(binary.wrapper.get('.diff').text()).toBe('Binärdatei')
    expect(binary.facts()).toEqual(['geändert', 'minimap/karte ← main'])
    unmount?.()
    expect((await mountPane(() => diff({ patch: '' }))).wrapper.get('.diff').text()).toBe('Unverändert')
    const words = {
      unknown: 'Worktree unbekannt',
      unlisted: 'Keine Änderung mehr',
      unreadable: 'Datei nicht lesbar',
      git: 'Git nicht lesbar'
    } as const
    for (const [reason, word] of Object.entries(words)) {
      unmount?.()
      const { wrapper } = await mountPane(() => ({ reason: reason as WorktreeDiffReason }))
      expect(wrapper.get('.diff').text()).toBe(word)
      expect(wrapper.find('.open-file').exists()).toBe(false)
    }
    unmount?.()
    expect((await mountPane(() => new Error('weg'))).wrapper.get('.diff').text()).toBe('Git nicht lesbar')
  })

  it('„Datei öffnen“ zeigt die Datei, nicht bei einer gelöschten', async () => {
    const { wrapper, view } = await mountPane(() => diff())
    expect(wrapper.get('.open-file').classes()).toContain('quiet')
    await wrapper.get('.open-file').trigger('click')
    await flushPromises()
    expect(view.active?.content).toEqual({ kind: 'worktreeFile', path: 'src/neu.ts', worktree: WORKTREE })
    unmount?.()
    const gone = await mountPane(() => diff({ change: 'deleted' }))
    expect(gone.wrapper.find('.open-file').exists()).toBe(false)
  })

  it('in einem Commit: „Commit <kurz>“, einmal gelesen, nicht bei Meldungen des Beobachters (34)', async () => {
    const { api, view, facts } = await mountPane(() => diff({ range: null }), inCommit)
    expect(facts()).toEqual(['geändert', '+12 −3', 'Commit bbbbbbbb'])
    useWorktreesStore().worktrees = []
    await flushPromises()
    await view.navigate({ type: 'grid' })
    await flushPromises()
    await useViewOpenStore().showOverlay({ kind: 'worktreeDiff', target: inCommit })
    await flushPromises()
    expect(api.git.worktreeDiff).toHaveBeenCalledTimes(1)
  })

  it('liest bei jeder Meldung des Beobachters neu, nicht hinter dem Raster; der Stand bleibt bis zur Antwort', async () => {
    let patch = '@@ -1 +1 @@\n+eins\n'
    const { wrapper, api, view } = await mountPane(() => diff({ patch }))
    expect(api.git.worktreeDiff).toHaveBeenCalledTimes(1)
    patch = '@@ -1 +1 @@\n+zwei\n'
    useWorktreesStore().worktrees = []
    await wrapper.vm.$nextTick()
    expect(wrapper.get('tr.added .text').text()).toBe('eins')
    await flushPromises()
    expect(wrapper.get('tr.added .text').text()).toBe('zwei')
    await view.navigate({ type: 'grid' })
    useWorktreesStore().worktrees = []
    await flushPromises()
    expect(api.git.worktreeDiff).toHaveBeenCalledTimes(2)
  })

  it('eine offene Änderung liest auch neu, wenn der Beobachter nachsah und die Listen gleich blieben (Q49)', async () => {
    let patch = '@@ -1 +1 @@\n+eins\n'
    const { wrapper, api, view } = await mountPane(() => diff({ patch }), open)
    const before = wrapper.getComponent(DiffBody).props('view')
    api.emit('git.looked', 'worktrees')
    await flushPromises()
    expect(api.git.worktreeDiff).toHaveBeenCalledTimes(2)
    // Gleicher Inhalt: derselbe Stand, nichts wird neu gezeichnet und nichts rollt.
    expect(wrapper.getComponent(DiffBody).props('view')).toBe(before)
    patch = '@@ -1 +1 @@\n+zwei\n'
    // Im Hauptordner sah jemand anderes nach.
    api.emit('git.looked', 'checkout')
    await flushPromises()
    expect(wrapper.get('tr.added .text').text()).toBe('eins')
    api.emit('git.looked', 'worktrees')
    await flushPromises()
    expect(wrapper.get('tr.added .text').text()).toBe('zwei')
    await view.navigate({ type: 'grid' })
    api.emit('git.looked', 'worktrees')
    await flushPromises()
    expect(api.git.worktreeDiff).toHaveBeenCalledTimes(3)
  })

  it('im Hauptordner zählt der Blick auf den Checkout; was committet ist, liest danach nicht neu', async () => {
    const main = await mountPane(() => diff(), { ...open, worktree: null })
    main.api.emit('git.looked', 'worktrees')
    main.api.emit('git.looked', 'checkout')
    await flushPromises()
    expect(main.api.git.worktreeDiff).toHaveBeenCalledTimes(2)
    main.wrapper.unmount()
    for (const target of [committed, inCommit]) {
      const { api, wrapper } = await mountPane(() => diff(), target)
      api.emit('git.looked', 'worktrees')
      await flushPromises()
      expect(api.git.worktreeDiff).toHaveBeenCalledTimes(1)
      wrapper.unmount()
    }
  })
})
