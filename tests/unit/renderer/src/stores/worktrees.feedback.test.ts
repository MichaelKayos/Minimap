import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'

/** Der Aufbau ab dem Klick und sichtbare Fehler an den Worktrees (worktree-management/21). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
})

const form = {
  base: 'main',
  bases: ['main'],
  dirty: false,
  short: '7f3a',
  names: { name: 'session-7f3a', branch: 'minimap/session-7f3a', path: '/repo.worktrees/session-7f3a' }
}

function ready() {
  const store = useWorktreesStore()
  store.follow()
  api.emit('git.worktreeSupport', 'git')
  api.emit('git.worktrees', [])
  return store
}

/** Eine Antwort, die erst kommt, wenn der Test sie gibt. */
function held<T>() {
  let give: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolve) => (give = resolve))
  return { promise, give }
}

const stepsOf = () => useTerminalsStore().newSession?.build.steps.map(({ key, state }) => `${key}:${state}`)

describe('Schnellstart in einem neuen Worktree zeigt seinen Aufbau ab dem Klick', () => {
  it('„Worktree wird angelegt“ läuft, während Basis und Namen gelesen werden; danach der Start damit', async () => {
    const store = ready()
    const answer = held<typeof form>()
    api.newSession.worktreeForm.mockReturnValue(answer.promise)
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const started = store.quickStart('new')
    await flushPromises()
    expect(stepsOf()?.[0]).toBe('worktree:running')
    expect(api.newSession.start).not.toHaveBeenCalled()
    answer.give({ ...form, prepares: true } as typeof form)
    await started
    const sent = api.newSession.start.mock.calls[0]![0]
    expect(sent.request).toEqual({
      folder: '',
      model: 'opus',
      name: '',
      prompt: '',
      worktree: { kind: 'new', base: 'main', short: '7f3a', prepares: true }
    })
    // Dieselbe Anfrage vom ersten Bild bis zum Start: Der Fortschritt des Hauptprozesses passt.
    expect(sent.requestId).toBe(1)
  })

  it('ohne freien Namen scheitert der Schritt; „Erneut versuchen“ liest Basis und Namen neu und startet', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockResolvedValueOnce({ base: 'main', bases: ['main'], dirty: false, short: 'x' })
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await store.quickStart('new')
    expect(stepsOf()?.[0]).toBe('worktree:failed')
    expect(useTerminalsStore().newSession?.build.failure).toBe('Kein neuer Worktree: kein freier Name oder Ort')
    expect(api.newSession.start).not.toHaveBeenCalled()

    api.newSession.worktreeForm.mockResolvedValueOnce(form)
    await useNewSessionStore().retryNewSession()
    await flushPromises()
    expect(api.newSession.worktreeForm).toHaveBeenCalledTimes(2)
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({ worktree: expect.objectContaining({ kind: 'new' }) })
      })
    )
  })

  it('scheitert das Lesen, scheitert der Schritt sichtbar', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockRejectedValue(new Error('kaputt'))
    await store.quickStart('new')
    expect(stepsOf()?.[0]).toBe('worktree:failed')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('ein Start am Ticket in einem neuen Worktree ebenso, mit Absatz für den Agenten und Ticket', async () => {
    const store = ready()
    const ticket = '.scratch/board/issues/12-karte.md'
    const answer = held<typeof form>()
    api.newSession.worktreeForm.mockReturnValue(answer.promise)
    api.newSession.choices.mockResolvedValue({ folder: '/repo', model: 'opus' } as never)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const started = store.startAt(
      { ticket, feature: 'board' },
      true,
      { name: 'Karte', prompt: 'Bau die Karte.' },
      { path: ticket }
    )
    await flushPromises()
    expect(stepsOf()?.[0]).toBe('worktree:running')
    answer.give(form)
    await started
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          folder: '',
          name: 'Karte',
          prompt: expect.stringContaining(`Dein Ticket liegt im Worktree unter ${ticket}.`),
          worktree: expect.objectContaining({ kind: 'new', ticket, feature: 'board' })
        })
      })
    )
  })
})

describe('Fehler an den Worktrees erreichen den Nutzer', () => {
  it('lässt sich das Zusammenführen nicht starten, sagt es ein Hinweis', async () => {
    api.newSession.choices.mockRejectedValue(new Error('weg'))
    const store = useWorktreesStore()
    store.merge('/repo.worktrees/a')
    await store.startMerge('Worktree zusammenführen', 'x')
    expect(useNoticesStore().notice?.text).toBe('Zusammenführen ließ sich nicht starten.')
  })

  it('scheitert das Öffnen eines Ordners, sagt es ein Hinweis', async () => {
    api.worktrees.openFolder.mockRejectedValue(new Error('weg'))
    await useWorktreeManagementStore().openFolder('/repo.worktrees/a')
    expect(useNoticesStore().notice?.text).toBe('Der Ordner ließ sich nicht öffnen.')
  })

  it('scheitert ein Schnellstart in einem vorhandenen Worktree, sagt es ein Hinweis', async () => {
    api.newSession.choices.mockRejectedValue(new Error('weg'))
    await ready().quickStart('/repo.worktrees/a')
    expect(useNoticesStore().notice?.text).toBe('Die neue Session ließ sich nicht starten.')
  })
})
