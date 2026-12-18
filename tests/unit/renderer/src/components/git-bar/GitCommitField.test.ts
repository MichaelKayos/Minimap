import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import type { CommitSuggestOutcome } from '@src/shared/git/commit-suggest'
import type { GitAction } from '@src/shared/git/git-actions'
import type { WorkingChange, WorkingState } from '@src/shared/git/working-changes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import GitCommitField from '@src/renderer/src/components/git-bar/GitCommitField.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const HEAD = 'a'.repeat(40)
const stagedFile = (path: string): WorkingChange => ({
  path,
  from: null,
  change: 'modified',
  staging: 'staged',
  staged: { added: 1, deleted: 0 },
  unstaged: null
})

const review = { head: HEAD, branch: 'main', location: '1'.repeat(64), stamp: '2'.repeat(64) }
const stateOf = (overrides: Partial<WorkingState> = {}): WorkingState => ({
  review,
  head: HEAD,
  branch: 'main',
  upstream: 'origin/main',
  changes: [stagedFile('a.ts'), stagedFile('b.ts')],
  ...overrides
})

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountField(state: WorkingState = stateOf()) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitCommitField, { pinia, props: { state } })
  unmount = () => mounted.wrapper.unmount()
  const { api } = mounted
  api.answer(contract.gitActions.run, () => ({ ok: true }))
  api.answer(contract.gitActions.suggestCommit, () => ({ ok: true, message: 'Vorgeschlagene Nachricht' }))
  api.answer(contract.gitActions.cancelSuggest, () => undefined)
  api.answer(contract.gitBar.workingState, () => ({ ok: true, ...stateOf({ changes: [] }) }))
  api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
  return { wrapper: mounted.wrapper, api }
}

const ranActions = (api: ReturnType<typeof mountField>['api']): GitAction[] =>
  api.gitActions.run.mock.calls.map(([{ action }]) => action)

describe('GitCommitField (git-integration/05)', () => {
  it('zeigt „Commit (n)“ erst mit Nachricht und vorgemerkten Dateien aktiv; Klick committet und leert das Feld', async () => {
    const { wrapper, api } = mountField()
    const main = wrapper.get('[data-command="git-commit"]')
    expect(main.text()).toBe('Commit (2)')
    expect(main.attributes('disabled')).toBeDefined()

    const textarea = wrapper.get('textarea.commit-message')
    await textarea.setValue('  Leiste: Commit-Feld  ')
    expect(main.attributes('disabled')).toBeUndefined()

    await main.trigger('click')
    await flushPromises()
    expect(ranActions(api)).toEqual([{ kind: 'commit', manual: true, review, message: 'Leiste: Commit-Feld' }])
    expect((textarea.element as HTMLTextAreaElement).value).toBe('')
    expect(api.gitBar.workingState).toHaveBeenCalled()
    expect(api.gitBar.history).toHaveBeenCalled()
  })

  it('ohne vorgemerkte Dateien bleibt Commit auch mit Nachricht gesperrt', async () => {
    const { wrapper } = mountField(stateOf({ changes: [] }))
    expect(wrapper.get('[data-command="git-commit"]').text()).toBe('Commit')
    await wrapper.get('textarea.commit-message').setValue('Nachricht')
    expect(wrapper.get('[data-command="git-commit"]').attributes('disabled')).toBeDefined()
  })

  it('Mod+Enter im Textfeld committet nur, wenn Commit erlaubt ist', async () => {
    const { wrapper, api } = mountField()
    const textarea = wrapper.get('textarea.commit-message')
    await textarea.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(api.gitActions.run).not.toHaveBeenCalled()

    await textarea.setValue('Schnell-Commit')
    await textarea.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(ranActions(api)).toEqual([{ kind: 'commit', manual: true, review, message: 'Schnell-Commit' }])
  })

  it.each(['git-commit-push', 'git-amend'])('das Menü startet %s mit der angezeigten Auswahl', async (id) => {
    const { wrapper, api } = mountField()
    await wrapper.get('textarea.commit-message').setValue('Änderung')
    await wrapper.get('.commit-actions .more').trigger('click')
    const button = wrapper.get('[data-command="' + id + '"]')
    expect(button.attributes('aria-disabled')).toBeUndefined()
    await button.trigger('click')
    await flushPromises()
    expect(ranActions(api)).toEqual([
      id === 'git-amend'
        ? { kind: 'amend', review, message: 'Änderung' }
        : { kind: 'commit', manual: true, review, message: 'Änderung', publish: {} }
    ])
  })

  it('Amend behält ohne Nachricht den alten Text und braucht einen Elternstand', async () => {
    const { wrapper, api } = mountField()
    await wrapper.get('.commit-actions .more').trigger('click')
    await wrapper.get('[data-command="git-amend"]').trigger('click')
    await flushPromises()
    expect(ranActions(api)).toEqual([{ kind: 'amend', review }])
    await wrapper.setProps({ state: stateOf({ head: null }) })
    await wrapper.get('.commit-actions .more').trigger('click')
    expect(wrapper.get('[data-command="git-amend"]').attributes('aria-disabled')).toBe('true')
  })

  it('ohne bestätigten Stand bleibt der Auftrag gesperrt', async () => {
    const state = stateOf()
    delete state.review
    const { wrapper, api } = mountField(state)
    await wrapper.get('textarea.commit-message').setValue('Änderung')
    expect(wrapper.text()).toContain('erneut prüfen')
    await wrapper.get('textarea.commit-message').trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('zeigt ein Scheitern als Wort mit Git-Meldung im Tooltip', async () => {
    const { wrapper, api } = mountField()
    api.answer(contract.gitActions.run, () => ({ ok: false, reason: 'failed', gitMessage: 'hook declined' }))
    await wrapper.get('textarea.commit-message').setValue('Test')
    await wrapper.get('[data-command="git-commit"]').trigger('click')
    await flushPromises()

    const status = wrapper.get('.commit-failure')
    expect(status.text()).toContain('Commit')
    expect(status.attributes('title')).toBe('hook declined')
  })

  it('sperrt den Vorschlagen-Knopf ohne vorgemerkte Dateien oder ohne Claude und nennt den Grund als Wort', async () => {
    const { wrapper } = mountField(stateOf({ changes: [] }))
    const button = wrapper.get('[data-action="suggest-commit"]')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toContain('Keine Dateien vorgemerkt')
    expect(button.attributes('aria-label')).toContain('Keine Dateien vorgemerkt')

    await wrapper.setProps({ state: stateOf() })
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBe('Nachricht vorschlagen')

    useStartupStore().problem = { missing: 'claude', fix: { kind: 'install', command: 'install' }, details: '' }
    await flushPromises()
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toContain('Claude Code nicht verfügbar')
  })

  it('zeigt „Wird vorgeschlagen …“ mit „Abbrechen“, übernimmt den Vorschlag bearbeitbar und fragt bei Text nach', async () => {
    const { wrapper, api } = mountField()
    let finish!: (outcome: CommitSuggestOutcome) => void
    api.answer(
      contract.gitActions.suggestCommit,
      () => new Promise<CommitSuggestOutcome>((resolve) => (finish = resolve))
    )

    await wrapper.get('[data-action="suggest-commit"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.suggest-status').text()).toContain('Wird vorgeschlagen …')
    expect(wrapper.get('.suggest-cancel').text()).toBe('Abbrechen')
    expect(wrapper.get('textarea.commit-message').attributes('disabled')).toBeDefined()

    finish({ ok: true, message: 'Git-Leiste: Vorschlag übernommen' })
    await flushPromises()
    const textarea = wrapper.get('textarea.commit-message')
    expect(textarea.attributes('disabled')).toBeUndefined()
    expect((textarea.element as HTMLTextAreaElement).value).toBe('Git-Leiste: Vorschlag übernommen')

    await textarea.setValue('Eigener Entwurf')
    await wrapper.get('[data-action="suggest-commit"]').trigger('click')
    await flushPromises()
    expect(useDialogsStore().question?.title).toBe('Nachricht ersetzen?')
    useDialogsStore().answer(false)
    await flushPromises()
    expect((textarea.element as HTMLTextAreaElement).value).toBe('Eigener Entwurf')
  })

  it('bricht laufenden Vorschlag über „Abbrechen“ ab und zeigt Fehler als Wort', async () => {
    const { wrapper, api } = mountField()
    api.answer(contract.gitActions.suggestCommit, () => new Promise<CommitSuggestOutcome>(() => undefined))

    await wrapper.get('[data-action="suggest-commit"]').trigger('click')
    await flushPromises()
    await wrapper.get('.suggest-cancel').trigger('click')
    await flushPromises()
    expect(api.gitActions.cancelSuggest).toHaveBeenCalled()
    expect(wrapper.find('.suggest-status').exists()).toBe(false)

    api.answer(contract.gitActions.suggestCommit, () => ({ ok: false, reason: 'claude-missing' }))
    await wrapper.get('[data-action="suggest-commit"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.commit-failure').text()).toBe('Claude Code nicht gefunden')
  })
})
