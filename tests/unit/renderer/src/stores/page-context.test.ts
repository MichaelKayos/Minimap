import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageContextStore } from '@src/renderer/src/stores/page-context'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useFileCursorStore } from '@src/renderer/src/stores/file-cursor'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { session } from '../../../builders'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('Ansicht des Fensters an den Hauptprozess (agenten-zugriff/05)', () => {
  it('meldet die Ansicht sofort beim Folgen, Änderungen höchstens alle 250 ms, mit dem Schalter', async () => {
    const scope = effectScope()
    const store = usePageContextStore()
    scope.run(() => store.follow())
    expect(api.view.changed).toHaveBeenLastCalledWith({ subject: { kind: 'grid', counts: {} }, included: true })

    useSessionsStore().sessions = [session({ status: 'running' })]
    store.included = false
    await nextTick()
    expect(api.view.changed).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(250)
    expect(api.view.changed).toHaveBeenLastCalledWith({
      subject: { kind: 'grid', counts: { running: 1 } },
      included: false
    })
    scope.stop()
  })

  it('meldet beim Fokus des Fensters erneut und nach dem Ende des Folgens nichts mehr', async () => {
    const scope = effectScope()
    const store = usePageContextStore()
    scope.run(() => store.follow())
    vi.advanceTimersByTime(300)
    window.dispatchEvent(new Event('focus'))
    expect(api.view.changed).toHaveBeenCalledTimes(2)
    scope.stop()
    store.included = false
    await nextTick()
    vi.advanceTimersByTime(300)
    window.dispatchEvent(new Event('focus'))
    expect(api.view.changed).toHaveBeenCalledTimes(2)
  })
})

describe('typisierte Ansicht aus den Stores (agenten-zugriff/05)', () => {
  const subject = () => usePageContextStore().context.subject

  it('nennt die Session mit Kennung, Titel und Status, nie die ersten Worte des Chats', async () => {
    useSessionsStore().sessions = [
      session({ id: 's1', status: 'needs-you', title: undefined, lastMessage: 'geheimer Plan' })
    ]
    await useViewOpenStore().open({ kind: 'session', id: sid('s1'), reading: false })
    expect(subject()).toEqual({ kind: 'session', sessionId: 's1', title: 'Unbenannte Session', status: 'needs-you' })
  })

  it('nennt eine Datei der Umgebung relativ und gibt sie als Verweis mit, eine Kopie mit ihrem Pfad', async () => {
    useEnvironmentStore().environment = { path: 'C:/repo', name: 'repo' }
    await useViewOpenStore().open({ kind: 'file', path: 'C:/repo/src/a.ts' })
    expect(subject()).toEqual({ kind: 'file', entry: 'src/a.ts' })
    expect(usePageContextStore().context.file).toBe('src/a.ts')
    await useViewStore().navigate({
      type: 'show',
      content: { kind: 'ticketCopy', path: 'issues/01.md', worktree: 'w' }
    })
    expect(subject()).toEqual({ kind: 'file', entry: 'issues/01.md' })
    expect(usePageContextStore().context.file).toBeUndefined()
  })

  it('nennt Zeile und Auswahl nur für die Datei, in der sie gemeldet wurden', async () => {
    useEnvironmentStore().environment = { path: 'C:/repo', name: 'repo' }
    await useViewOpenStore().open({ kind: 'file', path: 'C:/repo/src/a.ts' })
    const cursors = useFileCursorStore()
    cursors.report('C:/repo/src/a.ts', { line: 7, selection: { from: 5, to: 7 } })
    expect(subject()).toEqual({ kind: 'file', entry: 'src/a.ts', line: 7, selection: { from: 5, to: 7 } })
    cursors.report('C:/repo/src/b.ts', { line: 2 })
    expect(subject()).toEqual({ kind: 'file', entry: 'src/a.ts' })
    cursors.report('C:/repo/src/a.ts', { line: 3 })
    cursors.forget('C:/repo/src/a.ts')
    expect(subject()).toEqual({ kind: 'file', entry: 'src/a.ts' })
  })

  it('meldet die letzte Auswahl einer schnellen Folge nach Ablauf der Frist', async () => {
    useEnvironmentStore().environment = { path: 'C:/repo', name: 'repo' }
    await useViewOpenStore().open({ kind: 'file', path: 'C:/repo/src/a.ts' })
    const scope = effectScope()
    scope.run(() => usePageContextStore().follow())
    const cursors = useFileCursorStore()
    for (const line of [2, 3, 4]) {
      cursors.report('C:/repo/src/a.ts', { line })
      await nextTick()
    }
    vi.advanceTimersByTime(250)
    expect(api.view.changed).toHaveBeenLastCalledWith({
      subject: { kind: 'file', entry: 'src/a.ts', line: 4 },
      included: true
    })
    scope.stop()
  })

  it('nennt den Vergleich eines Diffs', async () => {
    await useViewOpenStore().open({ kind: 'gitDiff', target: { kind: 'staged', path: 'src/a.ts', from: null } })
    expect(subject()).toEqual({ kind: 'diff', entry: 'src/a.ts', base: 'index' })
  })

  it('nennt auf dem Board Feature, offenes Ticket und Filter', async () => {
    await useViewStore().navigate({ type: 'board', feature: 'suche' })
    useWorkflowStateStore().ticketPath = '.scratch/suche/issues/01.md'
    useWorkflowNavigationStore().query = ' offen '
    expect(subject()).toEqual({
      kind: 'board',
      feature: 'suche',
      ticket: '.scratch/suche/issues/01.md',
      filter: 'offen'
    })
  })

  it('nennt Worktree, Prüfung und einfache Seiten', async () => {
    await useViewStore().navigate({ type: 'worktree', path: null })
    expect(subject()).toEqual({ kind: 'worktree', path: null })
    await useViewStore().navigate({ type: 'review', path: 'feature/x' })
    expect(subject()).toEqual({ kind: 'review', path: 'feature/x' })
    await useViewStore().navigate({ type: 'features', epic: 'Epic A' })
    expect(subject()).toEqual({ kind: 'features', epic: 'Epic A' })
    await useViewStore().navigate({ type: 'costs' })
    expect(subject()).toEqual({ kind: 'page', page: 'costs' })
  })

  it('nennt die weiteren Felder einer geteilten Ansicht', async () => {
    await useViewOpenStore().open({ kind: 'workflowRun', runId: 'r1', title: 'Review' })
    await useViewStore().navigate({ type: 'split', edge: 'right', content: { kind: 'gitRemoteBranches' } })
    expect(subject()).toEqual({ kind: 'page', page: 'gitRemoteBranches' })
    expect(usePageContextStore().context.panes).toEqual([{ kind: 'run', title: 'Review' }])
  })
})
