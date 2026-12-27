import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { CommitSuggestOutcome } from '@src/shared/git/commit-suggest'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitCommitStore } from '@src/renderer/src/stores/git-commit'
import { useGitCommitSuggestStore } from '@src/renderer/src/stores/git-commit-suggest'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { fakeApi } from '../../../api-module'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

function setup() {
  setActivePinia(createPinia())
  const api = fakeApi()
  api.answer(contract.gitActions.suggestCommit, () => ({ ok: true, message: 'Git-Leiste: Vorschlag' }))
  api.answer(contract.gitActions.cancelSuggest, () => undefined)
  return {
    api,
    commit: useGitCommitStore(),
    suggest: useGitCommitSuggestStore(),
    dialogs: useDialogsStore(),
    startup: useStartupStore()
  }
}

describe('useGitCommitSuggestStore (git-integration/07)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('übernimmt den Vorschlag in das Commit-Feld', async () => {
    const { commit, suggest } = setup()
    expect(await suggest.suggest()).toBe(true)
    expect(commit.message).toBe('Git-Leiste: Vorschlag')
    expect(suggest.suggesting).toBe(false)
    expect(suggest.failure).toBeUndefined()
  })

  it('fragt bei vorhandener Nachricht vor dem Überschreiben nach', async () => {
    const { api, commit, suggest, dialogs } = setup()
    commit.message = 'Eigene Nachricht\nZweite Zeile'

    const declined = suggest.suggest()
    expect(dialogs.question?.title).toBe('Nachricht ersetzen?')
    expect(dialogs.question?.body).toContain('Eigene Nachricht')
    dialogs.answer(false)
    expect(await declined).toBe(false)
    expect(api.gitActions.suggestCommit).not.toHaveBeenCalled()
    expect(commit.message).toBe('Eigene Nachricht\nZweite Zeile')

    const accepted = suggest.suggest()
    dialogs.answer(true)
    expect(await accepted).toBe(true)
    expect(commit.message).toBe('Git-Leiste: Vorschlag')
  })

  it('bricht den laufenden Vorschlag ab und verwirft späte Antworten', async () => {
    const { api, commit, suggest } = setup()
    let resolveSuggest!: (value: CommitSuggestOutcome) => void
    api.answer(
      contract.gitActions.suggestCommit,
      () => new Promise<CommitSuggestOutcome>((resolve) => (resolveSuggest = resolve))
    )

    const running = suggest.suggest()
    expect(suggest.suggesting).toBe(true)

    suggest.cancel()
    expect(suggest.suggesting).toBe(false)
    expect(api.gitActions.cancelSuggest).toHaveBeenCalledWith({ requestId: 1 })

    resolveSuggest({ ok: true, message: 'Zu spät' })
    expect(await running).toBe(false)
    expect(commit.message).toBe('')
    expect(suggest.failure).toBeUndefined()
  })

  it('merkt einen geschlossenen Fehlergrund, außer bei Abbruch', async () => {
    const { api, suggest } = setup()
    api.answer(contract.gitActions.suggestCommit, () => ({ ok: false, reason: 'timeout' }))
    expect(await suggest.suggest()).toBe(false)
    expect(suggest.failure).toBe('timeout')

    api.answer(contract.gitActions.suggestCommit, () => ({ ok: false, reason: 'cancelled' }))
    expect(await suggest.suggest()).toBe(false)
    expect(suggest.failure).toBeUndefined()
  })

  it('startet nicht, wenn Claude Code laut Startup-Store nicht verfügbar ist', async () => {
    const { api, suggest, startup } = setup()
    startup.problem = { missing: 'claude', fix: { kind: 'install', command: 'install' }, details: '' }
    expect(await suggest.suggest()).toBe(false)
    expect(api.gitActions.suggestCommit).not.toHaveBeenCalled()
  })
})
