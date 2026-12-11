import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { session } from '../../../builders'
import { sid } from '@tests/fakes/session-id'
import { NO_WORKTREE } from '@src/renderer/src/sessions/worktree-choice'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Worktrees der Umgebung im Speicher der Oberfläche (worktree-management/08)', () => {
  it('meldet sich einmal an und übernimmt jeden Stand', () => {
    const store = useWorktreesStore()
    store.follow()
    store.follow()
    expect(api.git.watchWorktrees).toHaveBeenCalledTimes(1)
    expect(store.worktrees).toEqual([])

    api.emit('git.worktrees', [
      {
        path: '/repo.worktrees/a',
        branch: 'minimap/a',
        base: 'main',
        owner: { kind: 'feature', feature: 'a' },
        state: null,
        since: 0
      }
    ])
    expect(store.worktrees.map(({ path }) => path)).toEqual(['/repo.worktrees/a'])
  })
})

describe('Schalter, Vorauswahl und Rückfrage an den Einstiegen (worktree-management/05)', () => {
  const ticketPath = '.scratch/board/issues/12-karte.md'
  const own = {
    path: '/repo.worktrees/board-12',
    branch: 'minimap/board/12-karte',
    base: 'main',
    owner: { kind: 'ticket' as const, feature: 'board', number: '12' },
    state: { kind: 'clean' as const },
    since: 1
  }
  const form = {
    base: 'main',
    bases: ['main'],
    dirty: false,
    short: '7f3a',
    names: { name: 'board-12', branch: 'minimap/board/12-karte', path: '/repo.worktrees/board-12' }
  }

  function ready(worktrees: (typeof own)[] = []) {
    const store = useWorktreesStore()
    store.follow()
    api.emit('git.worktreeSupport', 'git')
    api.emit('git.worktrees', worktrees)
    return store
  }

  it('ohne Git nie ein Worktree, auch umgelegt nicht', () => {
    const store = useWorktreesStore()
    store.toggle({}, true)
    expect(store.choiceFor({}, true)).toBe('none')
  })

  it('der Worktree des Tickets ist vorausgewählt; umgelegt keiner, wieder umgelegt er', () => {
    const store = ready([own])
    const subject = { ticket: ticketPath, feature: 'board' }
    expect(store.choiceFor(subject, false)).toBe(own.path)
    store.toggle(subject, false)
    expect(store.choiceFor(subject, false)).toBe('none')
    expect(store.choiceFor({ feature: 'board' }, false)).toBe('none')
    store.toggle(subject, false)
    expect(store.choiceFor(subject, false)).toBe(own.path)
  })

  it('nach der Voreinstellung ein neuer; umgelegt keiner', () => {
    const store = ready()
    expect(store.choiceFor({}, true)).toBe('new')
    expect(store.choiceFor({}, false)).toBe('none')
    store.toggle({}, false)
    expect(store.choiceFor({}, false)).toBe('new')
  })

  it('ein neuer Worktree fragt den Hauptprozess nach Basis und Namen, mit dem Feature', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockResolvedValue(form)
    expect(await store.requestFor('new', { feature: 'board' })).toEqual({
      worktree: { kind: 'new', base: 'main', short: '7f3a', feature: 'board' }
    })
    expect(api.newSession.worktreeForm).toHaveBeenCalledWith({ feature: 'board' })
  })

  it('gibt es Befehle der Vorbereitung, bekommt der Start ihren Schritt mit (worktree-management/06)', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockResolvedValue({ ...form, prepares: true })
    expect(await store.requestFor('new', { ticket: ticketPath, feature: 'board' })).toEqual({
      worktree: { kind: 'new', base: 'main', short: '7f3a', ticket: ticketPath, feature: 'board', prepares: true }
    })
  })

  it('geht kein neuer, startet nichts und ein Hinweis sagt warum', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockResolvedValue({ unavailable: 'not-main', bases: [], dirty: false, short: 'x' })
    expect(await store.requestFor('new', {})).toBeUndefined()
    expect(useNoticesStore().notice?.text).toContain('Kein Hauptordner')
  })

  it('ohne freien Namen oder Ort startet nichts', async () => {
    const store = ready()
    api.newSession.worktreeForm.mockResolvedValue({ base: 'main', bases: ['main'], dirty: false, short: 'x' })
    expect(await store.requestFor('new', {})).toBeUndefined()
    expect(useNoticesStore().notice?.text).toBe('Kein neuer Worktree: kein freier Name oder Ort')
  })

  it('läuft im Worktree schon eine Session, fragt der Start; „Neuen Worktree“ startet in einem neuen', async () => {
    const store = ready([own])
    useSessionsStore().sessions = [session({ id: 'a', worktree: own.path, status: 'running', location: 'app' })]
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const request = { folder: '', name: '', prompt: '', worktree: { kind: 'existing' as const, path: own.path } }
    await store.start(request, undefined, { ticket: ticketPath, feature: 'board' })
    expect(store.busyQuestion).toMatchObject({ path: own.path, sessionId: 'a' })
    expect(api.newSession.start).not.toHaveBeenCalled()

    api.newSession.worktreeForm.mockResolvedValue(form)
    await store.answerBusy('new')
    expect(store.busyQuestion).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          worktree: { kind: 'new', base: 'main', short: '7f3a', ticket: ticketPath, feature: 'board' }
        })
      })
    )
  })

  it('jeder Start mit Auftrag im Worktree bekommt den Absatz für den Agenten, ein Schnellstart nicht (07, Q24)', async () => {
    const store = ready([own])
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const request = {
      folder: '',
      name: '',
      prompt: 'Bau die Karte.',
      worktree: { kind: 'new' as const, base: 'main', short: '7f3a' }
    }
    await store.start(request, undefined, { ticket: ticketPath, feature: 'board' })
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          prompt:
            'Bau die Karte.\n\nDu arbeitest im Worktree {{worktree}} (Branch {{branch}}, Basis {{base}}). ' +
            `Committe auf diesem Branch und merge nicht selbst. Dein Ticket liegt im Worktree unter ${ticketPath}.`
        })
      })
    )
    await store.start({ ...request, prompt: '' })
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: { ...request, prompt: '' } })
    )
    const { worktree: _none, ...plain } = request
    await store.start(plain)
    expect(api.newSession.start).toHaveBeenLastCalledWith(expect.objectContaining({ request: plain }))
    // Aus dem Dialog steht er schon sichtbar im Auftrag.
    await store.start(request, undefined, {}, 'shown')
    expect(api.newSession.start).toHaveBeenLastCalledWith(expect.objectContaining({ request }))
  })

  it('„Neuen Worktree“ in der Rückfrage tauscht den Absatz des Dialogs für den besetzten Worktree aus', async () => {
    const store = ready([own])
    useSessionsStore().sessions = [session({ id: 'a', worktree: own.path, status: 'running', location: 'app' })]
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const shown =
      'Du arbeitest im Worktree board-12 (Branch minimap/board/12-karte, Basis main). Committe auf diesem Branch und merge nicht selbst.'
    const request = {
      folder: '',
      name: '',
      prompt: `Los\n\n${shown}`,
      worktree: { kind: 'existing' as const, path: own.path }
    }
    await store.start(request, undefined, {}, 'shown')
    api.newSession.worktreeForm.mockResolvedValue(form)
    await store.answerBusy('new')
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          prompt:
            'Los\n\nDu arbeitest im Worktree {{worktree}} (Branch {{branch}}, Basis {{base}}). Committe auf diesem Branch und merge nicht selbst.'
        })
      })
    )
  })

  it('„Trotzdem hier starten“ startet wie gedacht, „Abbrechen“ nichts; eine beendete Session fragt nicht', async () => {
    const store = ready([own])
    useSessionsStore().sessions = [session({ id: 'a', worktree: own.path, status: 'running', location: 'app' })]
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const request = { folder: '', name: '', prompt: '', worktree: { kind: 'existing' as const, path: own.path } }
    await store.start(request)
    await store.answerBusy('cancel')
    expect(api.newSession.start).not.toHaveBeenCalled()
    await store.start(request)
    await store.answerBusy('here')
    expect(api.newSession.start).toHaveBeenCalledWith(expect.objectContaining({ request }))

    useSessionsStore().sessions = [session({ id: 'a', worktree: own.path, status: 'ended', location: 'nowhere' })]
    await store.start(request)
    expect(store.busyQuestion).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledTimes(2)
  })

  it('Schnellstart dort, wo man ist: im gezeigten Worktree, im Hauptordner ohne, im Raster nach der Voreinstellung', async () => {
    const store = ready([own])
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    // Ansicht eines Worktrees: dort, auch ohne Voreinstellung.
    expect(store.quickStartIn(own.path, false)).toBe(true)
    await flushPromises()
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ request: expect.objectContaining({ worktree: { kind: 'existing', path: own.path } }) })
    )
    // Ansicht des Hauptordners: Der Aufrufer startet selbst, ohne Worktree, auch mit Voreinstellung.
    expect(store.quickStartIn(NO_WORKTREE, true)).toBe(false)
    // Ganzes Raster: nach der Voreinstellung.
    expect(store.quickStartIn(undefined, false)).toBe(false)
    api.newSession.worktreeForm.mockResolvedValue(form)
    expect(store.quickStartIn(undefined, true)).toBe(true)
    await flushPromises()
    expect(api.newSession.worktreeForm).toHaveBeenCalledTimes(1)
    expect(api.newSession.start).toHaveBeenCalledTimes(2)
  })
})

describe('„Zusammenführen …“ (worktree-management/10)', () => {
  it('ist angeboten und öffnet die Auswahl für den Worktree', () => {
    const store = useWorktreesStore()
    expect(store.offers.merge).toBe(true)
    store.merge('/repo.worktrees/a')
    expect(store.merging).toBe('/repo.worktrees/a')
    store.closeMerge()
    expect(store.merging).toBeUndefined()
  })

  it('schließt die Auswahl und startet im vorhandenen Worktree', async () => {
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    const store = useWorktreesStore()
    store.merge('/repo.worktrees/a')
    await store.startMerge('Worktree zusammenführen', 'Führe den Worktree a zusammen.')
    expect(store.merging).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: {
          folder: '',
          model: 'opus',
          name: 'Worktree zusammenführen',
          prompt: 'Führe den Worktree a zusammen.',
          worktree: { kind: 'existing', path: '/repo.worktrees/a' }
        }
      })
    )
  })

  it('läuft im Worktree schon eine Session, fragt es erst, ohne „Neuen Worktree“ und ohne Absatz (Q12)', async () => {
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    useSessionsStore().sessions = [
      session({ id: 'a', worktree: '/repo.worktrees/a', status: 'running', location: 'app' })
    ]
    const store = useWorktreesStore()
    store.merge('/repo.worktrees/a')
    await store.startMerge('Worktree zusammenführen', 'Führe den Worktree a zusammen.')
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(store.busyQuestion).toMatchObject({ path: '/repo.worktrees/a', sessionId: 'a', offersNew: false })
    await store.answerBusy('here')
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.objectContaining({ prompt: 'Führe den Worktree a zusammen.' }) })
    )
  })

  it('startet nichts ohne offene Auswahl', async () => {
    const store = useWorktreesStore()
    await store.startMerge('Worktree zusammenführen', 'x')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
})

describe('„Im Terminal öffnen“ (worktree-management/22)', () => {
  it('ist angeboten und öffnet eine Shell im Worktree', () => {
    const store = useWorktreesStore()
    expect(store.offers.shell).toBe(true)
    store.openShell('/repo.worktrees/a')
    expect(useShellsStore().shells).toEqual([
      { id: '1', state: 'open', connected: false, worktree: '/repo.worktrees/a' }
    ])
  })

  it('beim Hauptordner (`null`) im Hauptordner', () => {
    useWorktreesStore().openShell(null)
    expect(useShellsStore().shells).toEqual([{ id: '1', state: 'open', connected: false }])
  })
})
