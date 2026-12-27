import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { contract } from '@src/shared/contract'
import type { GitAction } from '@src/shared/git/git-actions'
import type { WorkingChange, WorkingState } from '@src/shared/git/working-changes'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import GitChanges from '@src/renderer/src/components/git-bar/GitChanges.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const change = (path: string, rest: Partial<WorkingChange> = {}): WorkingChange => ({
  path,
  from: null,
  change: 'modified',
  staging: 'unstaged',
  staged: null,
  unstaged: null,
  ...rest
})

const state: WorkingState = {
  head: 'a'.repeat(40),
  branch: 'main',
  upstream: 'origin/main',
  changes: [
    change('konflikt.md', { change: 'conflict' }),
    change('halb.ts', { staging: 'partly' }),
    change('neu-name.ts', { change: 'renamed', from: 'alt-name.ts', staging: 'staged' }),
    change('frisch.txt', { change: 'untracked' })
  ]
}

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountChanges(workingState: WorkingState = state) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitChanges, {
    pinia,
    props: { state: workingState, shownDiff: undefined }
  })
  unmount = () => mounted.wrapper.unmount()
  const { api } = mounted
  api.answer(contract.gitActions.run, () => ({ ok: true }))
  api.answer(contract.gitActions.sessionsInFolder, () => [])
  api.answer(contract.gitBar.workingState, () => ({ ok: true, ...workingState }))
  return { wrapper: mounted.wrapper, api }
}

const ranActions = (api: ReturnType<typeof mountChanges>['api']): GitAction[] =>
  api.gitActions.run.mock.calls.map(([{ action }]) => action)

describe('GitChanges (git-integration/05)', () => {
  it('trennt „Vorgemerkt“ und „Geändert“ mit Anzahl; teils vorgemerkte Dateien stehen in beiden', () => {
    const { wrapper } = mountChanges()
    expect(wrapper.get('.group-staged .caption').text()).toBe('Vorgemerkt')
    expect(wrapper.get('.group-staged .count').text()).toBe('2')
    expect(wrapper.get('.group-unstaged .caption').text()).toBe('Geändert')
    expect(wrapper.get('.group-unstaged .count').text()).toBe('2')
    expect(wrapper.findAll('.files-staged .file-row').map((r) => r.attributes('title'))).toEqual([
      'halb.ts',
      'neu-name.ts'
    ])
    expect(wrapper.findAll('.files-unstaged .file-row').map((r) => r.attributes('title'))).toEqual([
      'halb.ts',
      'frisch.txt'
    ])
  })

  it('＋ und − an einer Datei merken die ganze Datei vor bzw. nehmen sie (bei Umbenennung samt altem Namen) zurück', async () => {
    const { wrapper, api } = mountChanges()
    const unstagedButtons = wrapper.findAll('.files-unstaged .stage-button')
    expect(unstagedButtons[0]!.attributes('aria-label')).toBe('Vormerken')
    await unstagedButtons[1]!.trigger('click')
    await flushPromises()

    const stagedButtons = wrapper.findAll('.files-staged .stage-button')
    expect(stagedButtons[1]!.attributes('aria-label')).toBe('Zurücknehmen')
    await stagedButtons[1]!.trigger('click')
    await flushPromises()

    expect(ranActions(api)).toEqual([
      { kind: 'stage', paths: ['frisch.txt'] },
      { kind: 'unstage', paths: ['neu-name.ts', 'alt-name.ts'] }
    ])
  })

  it('„Alle vormerken“ und „Alle zurücknehmen“ an den Gruppenköpfen treffen alle Dateien der Gruppe', async () => {
    const { wrapper, api } = mountChanges()
    const stageAll = wrapper.get('.group-unstaged .stage-button')
    const unstageAll = wrapper.get('.group-staged .stage-button')
    expect(stageAll.attributes('aria-label')).toBe('Alle vormerken')
    expect(unstageAll.attributes('aria-label')).toBe('Alle zurücknehmen')

    await stageAll.trigger('click')
    await flushPromises()
    await unstageAll.trigger('click')
    await flushPromises()

    expect(ranActions(api)).toEqual([
      { kind: 'stage', paths: ['halb.ts', 'frisch.txt'] },
      { kind: 'unstage', paths: ['halb.ts', 'neu-name.ts', 'alt-name.ts'] }
    ])
  })

  it('Konflikte zeigen die Gruppe „Konflikte“ mit ＋ („Als gelöst vormerken“); laufende Aktion sperrt alle Knöpfe (I23)', async () => {
    const { wrapper, api } = mountChanges()
    expect(wrapper.get('.group-conflicts .caption').text()).toBe('Konflikte')
    expect(wrapper.get('.group-conflicts .count').text()).toBe('1')
    expect(wrapper.findAll('.group-conflicts .stage-button')).toHaveLength(0)

    const resolveButton = wrapper.get('.files-conflicts .stage-button')
    expect(resolveButton.attributes('aria-label')).toBe('Als gelöst vormerken')
    await resolveButton.trigger('click')
    await flushPromises()
    expect(ranActions(api)).toEqual([{ kind: 'stage', paths: ['konflikt.md'] }])

    useGitActionsStore().running = { requestId: 1, action: { kind: 'fetch' }, output: '', open: false }
    await flushPromises()
    for (const button of wrapper.findAll('.stage-button, .discard-button')) {
      expect(button.attributes('disabled')).toBeDefined()
    }
  })

  it('zeigt „Merge läuft – n Konflikte“ bzw. „Rebase läuft – Konflikte gelöst“ über den Gruppen (I9, I23)', async () => {
    const { wrapper } = mountChanges()
    useGitCheckoutStore().checkout = { changes: 4, conflicts: 1, ahead: 0, behind: 0, operation: 'merge' }
    await flushPromises()
    expect(wrapper.get('.operation').text()).toBe('Merge läuft – 1 Konflikt')

    const clean = mountChanges({ ...state, changes: [] })
    useGitCheckoutStore().checkout = { changes: 0, conflicts: 1, ahead: 0, behind: 0, operation: 'merge' }
    await flushPromises()
    expect(clean.wrapper.get('.operation').text()).toBe('Merge läuft – 1 Konflikt')
    useGitCheckoutStore().checkout = { changes: 0, conflicts: 0, ahead: 0, behind: 0, operation: 'rebase' }
    await flushPromises()
    expect(clean.wrapper.get('.operation').text()).toBe('Rebase läuft – Konflikte gelöst')
    expect(clean.wrapper.find('.clean').exists()).toBe(false)
  })

  it('Verwerfen steht nur unter „Geändert“ (Datei und Kopf), bestätigt eine geprüfte gemischte Auswahl (I4, I5, I17)', async () => {
    const { wrapper, api } = mountChanges()
    api.answer(contract.gitActions.sessionsInFolder, () => [{ id: sid('s1'), title: 'Agent 1', status: 'running' }])

    expect(wrapper.findAll('.files-conflicts .discard-button')).toHaveLength(0)
    expect(wrapper.findAll('.group-staged .discard-button')).toHaveLength(0)
    expect(wrapper.findAll('.files-staged .discard-button')).toHaveLength(0)

    const groupDiscard = wrapper.get('.group-unstaged .discard-button')
    expect(groupDiscard.attributes('aria-label')).toBe('Alle verwerfen …')
    const fileDiscards = wrapper.findAll('.files-unstaged .discard-button')
    expect(fileDiscards).toHaveLength(2)
    expect(fileDiscards[0]!.attributes('aria-label')).toBe('Verwerfen …')

    const proof = 'a'.repeat(64)
    api.answer(contract.gitActions.discardPreview, () => proof)
    api.answer(contract.gitActions.run, () => ({
      ok: false,
      reason: 'partial',
      discard: { folder: '/repo/.git/recovery', saved: ['frisch.txt'], restored: [], remaining: ['halb.ts'] }
    }))
    await groupDiscard.trigger('click')
    await flushPromises()

    const dialog = wrapper.get('.discard-dialog')
    expect(dialog.get('h1').text()).toBe('2 Änderungen verwerfen?')
    expect(dialog.text()).toContain('halb.ts')
    expect(dialog.text()).toContain('frisch.txt')
    expect(dialog.get('.untracked-warning').text()).toContain('Sicherungsordner')
    expect(dialog.get('.confirm').attributes('disabled')).toBeUndefined()
    expect(ranActions(api)).toEqual([])

    await dialog.get('.confirm').trigger('click')
    await flushPromises()

    expect(ranActions(api)).toEqual([{ kind: 'discard', tracked: ['halb.ts'], untracked: ['frisch.txt'], proof }])
    expect(wrapper.find('.discard-dialog').exists()).toBe(false)
    expect(wrapper.get('.recovery').text()).toContain('frisch.txt')
    expect(wrapper.get('.recovery').text()).toContain('halb.ts')
  })
})
