import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeDetails from '@src/renderer/src/components/sessions/WorktreeDetails.vue'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { git } from '@src/shared/contract/git'
import { worktrees } from '@src/shared/contract/worktrees'
import type { CommittedFile, WorktreeCommit, WorktreeCommitReason } from '@src/shared/git/worktree-details'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { createFakeApi } from '@tests/unit/fake-api'
import { spokenText } from '@tests/unit/spoken-text'
import { mountWithApp } from '@tests/unit/mount'

// Commits zum Aufklappen in der Ansicht eines Worktrees (worktree-management/34, Q55).

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const PATH = '/repo.worktrees/karte'
const FIRST = 'a'.repeat(40)
const SECOND = 'b'.repeat(40)

const view = (path = PATH): WorktreeView => ({
  path,
  branch: 'karte',
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'ahead', commits: 2 },
  since: 0
})

const file = (path: string, changes: Partial<CommittedFile> = {}): CommittedFile => ({
  path,
  from: null,
  change: 'modified',
  added: 3,
  deleted: 1,
  ...changes
})

const content = (changes: Partial<WorktreeCommit> = {}): WorktreeCommit => ({
  body: 'Warum:\n\n  - eingerückt',
  files: [
    file('src/karte.ts'),
    file('neu.ts', { from: 'alt.ts', change: 'renamed', added: 0, deleted: 0 }),
    file('weg.ts', { change: 'deleted', added: 0, deleted: 4 })
  ],
  fileCount: 3,
  ...changes
})

type Answer = WorktreeCommit | { reason: WorktreeCommitReason } | Error | Promise<never>

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function open(answer: (hash: string) => Answer = () => content()) {
  let hashes = [FIRST, SECOND]
  const api = createFakeApi()
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    ahead: hashes.length,
    commits: hashes.map((hash) => ({ hash, author: 'Ada', time: Date.now() - 120_000, subject: `Karte ${hash[0]}` })),
    files: [],
    fileCount: 0,
    uncommitted: []
  }))
  api.answer(worktrees.worktreeCommit, ({ hash }) => {
    const result = answer(hash)
    if (result instanceof Error) throw result
    if (result instanceof Promise) return result
    return 'reason' in result ? { ok: false, reason: result.reason } : { ok: true, ...result }
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  useWorktreesStore().worktrees = [view(), view('/repo.worktrees/plan')]
  const { wrapper } = mountWithApp(WorktreeDetails, {
    props: { path: PATH, environmentPath: '/repo', hidden: false },
    api,
    pinia
  })
  mounted = wrapper
  await flushPromises()
  const row = (index: number) => wrapper.findAll('button.commit-row')[index]!
  return {
    wrapper,
    api,
    row,
    states: () => wrapper.findAll('.commit-row').map((one) => one.attributes('aria-expanded')),
    async toggle(index: number) {
      await row(index).trigger('click')
      await flushPromises()
    },
    /** Eine Meldung des Beobachters, mit diesen Commits. */
    async report(commits = hashes) {
      hashes = commits
      useWorktreesStore().worktrees = [view(), view('/repo.worktrees/plan')]
      await flushPromises()
    }
  }
}

describe('Ein Commit klappt auf', () => {
  it('ist ein Knopf mit Pfeil und liest erst beim Aufklappen: Nachricht mit ihren Umbrüchen, Dateien wie oben', async () => {
    const { wrapper, api, row, states, toggle } = await open()
    expect(row(0).element.tagName).toBe('BUTTON')
    expect(row(0).find('svg').exists()).toBe(true)
    expect(states()).toEqual(['false', 'false'])
    expect(api.worktrees.worktreeCommit).not.toHaveBeenCalled()

    await toggle(0)
    expect(api.worktrees.worktreeCommit).toHaveBeenCalledWith({ worktree: PATH, hash: FIRST })
    expect(states()).toEqual(['true', 'false'])
    const body = wrapper.get('.commit-body')
    expect(body.attributes('id')).toBe(row(0).attributes('aria-controls'))
    expect(body.get('.commit-message').element.textContent).toBe('Warum:\n\n  - eingerückt')
    expect(body.findAll('.path').map((one) => spokenText(one.element))).toEqual([
      'src/karte.ts',
      'alt.ts nach neu.ts',
      'weg.ts'
    ])
    expect(body.findAll('.path [aria-hidden="true"]').map((one) => one.text())).toEqual(['→'])
    expect(body.findAll('.word').map((one) => one.text())).toEqual(['geändert', 'umbenannt', 'gelöscht'])
    expect(body.get('.lines').attributes('aria-label')).toBe('3 hinzugefügt, 1 entfernt')
    expect(body.findAll('.gone .path').map((one) => one.text())).toEqual(['weg.ts'])
  })

  it('bleibt bei einer neuen Meldung offen und liest nicht neu, auch nicht nach Zu- und Aufklappen', async () => {
    const { wrapper, api, states, toggle, report } = await open()
    await toggle(0)
    await report(['c'.repeat(40), FIRST, SECOND])
    expect(states()).toEqual(['false', 'true', 'false'])
    await toggle(1)
    expect(wrapper.find('.commit-body').exists()).toBe(false)
    await toggle(1)
    expect(wrapper.get('.commit-message').text()).toContain('Warum')
    expect(api.worktrees.worktreeCommit).toHaveBeenCalledTimes(1)
  })

  it('rutscht ein offener hinter die Grenze der Liste, zeigt sie alle', async () => {
    const { wrapper, states, toggle, report } = await open()
    await toggle(1)
    await report([...Array.from({ length: 12 }, (_, index) => index.toString(16).padStart(40, '0')), FIRST, SECOND])
    expect(states()).toHaveLength(14)
    expect(states().at(-1)).toBe('true')
    expect(wrapper.find('.worktree-commits .more').exists()).toBe(false)
  })

  it('beim Wechsel des Worktrees sind alle wieder zu', async () => {
    const { wrapper, states, toggle } = await open()
    await toggle(0)
    await wrapper.setProps({ path: '/repo.worktrees/plan' })
    await flushPromises()
    expect(states()).toEqual(['false', 'false'])
    await wrapper.setProps({ path: PATH })
    await flushPromises()
    expect(states()).toEqual(['false', 'false'])
  })

  it('leere Nachricht: nichts; keine Datei: „Keine Änderungen“', async () => {
    const { wrapper, toggle } = await open(() => content({ body: '', files: [], fileCount: 0 }))
    await toggle(0)
    expect(wrapper.find('.commit-message').exists()).toBe(false)
    expect(wrapper.get('.commit-body').text()).toBe('Keine Änderungen')
  })

  it('viele Dateien zeigen „und n weitere“, auch über der Grenze des Hauptprozesses', async () => {
    const files = Array.from({ length: 25 }, (_, index) => file(`f${index}.ts`))
    const { wrapper, toggle } = await open(() => content({ files, fileCount: 30 }))
    await toggle(0)
    const body = wrapper.get('.commit-body')
    expect(body.findAll('.file-row')).toHaveLength(20)
    expect(body.get('.more').text()).toBe('und 5 weitere')
    await body.get('button.more').trigger('click')
    expect(body.findAll('.file-row')).toHaveLength(25)
    expect(body.get('p.more').text()).toBe('und 5 weitere')
  })

  it('sagt „Wird gelesen …“ und jeden Grund als Wort; noch einmal aufgeklappt liest es neu', async () => {
    const pending = await open(() => new Promise<never>(() => {}))
    await pending.toggle(0)
    expect(pending.wrapper.get('.commit-body [role="status"]').text()).toBe('Wird gelesen …')
    mounted?.unmount()

    let answer: Answer = { reason: 'unlisted' }
    const { wrapper, toggle } = await open(() => answer)
    const words: [Answer, string][] = [
      [{ reason: 'unlisted' }, 'Nicht mehr in der Liste'],
      [{ reason: 'git' }, 'Git nicht lesbar'],
      [{ reason: 'unknown' }, 'Worktree unbekannt'],
      [new Error('weg'), 'Git nicht lesbar']
    ]
    for (const [next, word] of words) {
      answer = next
      await toggle(0)
      expect(wrapper.get('.commit-body [role="alert"]').text()).toBe(word)
      await toggle(0)
    }
    answer = content()
    await toggle(0)
    expect(wrapper.find('.commit-body [role="alert"]').exists()).toBe(false)
    expect(wrapper.get('.commit-message').text()).toContain('Warum')
  })
})

describe('Eine Datei eines Commits', () => {
  it('öffnet sich beim Klick; ± öffnet ihren Diff in diesem Commit und nennt ihn', async () => {
    const { wrapper, toggle } = await open()
    const opened = vi.spyOn(useViewOpenStore(), 'open').mockResolvedValue(true)
    const overlay = vi.spyOn(useViewOpenStore(), 'showOverlay').mockResolvedValue(false)
    await toggle(1)
    const body = wrapper.get('.commit-body')
    await body.get('button.path').trigger('click')
    expect(opened).toHaveBeenCalledWith({ kind: 'worktreeFile', path: 'src/karte.ts', worktree: PATH })
    const diff = body.findAll('.diff-button')[2]!
    expect(diff.attributes('aria-label')).toBe('Diff von weg.ts in bbbbbbbb')
    await diff.trigger('click')
    expect(overlay).toHaveBeenCalledWith({
      kind: 'worktreeDiff',
      target: { worktree: PATH, comparison: { kind: 'commit', hash: SECOND }, path: 'weg.ts' }
    })
  })
})
