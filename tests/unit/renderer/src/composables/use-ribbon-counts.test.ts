import { counts } from './ribbon-counts.testutil'
import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import type { WorktreeView } from '@src/shared/git/worktrees'

describe('useRibbonCounts: Zähler des Ribbons aus den Stores (app-rahmen/69)', () => {
  it('Sessions am Workspace: „braucht dich“ als Wort und als Zahl auf dem Symbol, archivierte zählen nicht', async () => {
    const { counts: words, badges } = await counts()
    useSessionsStore().sessions = [
      session({ id: 'a', status: 'needs-you' }),
      session({ id: 'b', status: 'needs-you' }),
      session({ id: 'c', status: 'needs-you', archived: true }),
      session({ id: 'd', status: 'running' })
    ]
    expect(words.value.workspace).toMatchObject({ tone: 'needs-you', spoken: true })
    expect(words.value.workspace?.text).toMatch(/^2 /)
    expect(badges.value.workspace).toBe(2)
  })

  it('ohne „braucht dich“ zählt „läuft“, ohne Zahl auf dem Symbol', async () => {
    const { counts: words, badges } = await counts()
    useSessionsStore().sessions = [session({ id: 'a', status: 'running' })]
    expect(words.value.workspace).toMatchObject({ tone: 'running', spoken: true })
    expect(badges.value.workspace).toBeUndefined()
  })

  it('Worktrees zählen nicht im Ribbon: Ihre Zahl steht am Kopf der Gruppe unter Arbeitsstände (M15, 74)', async () => {
    const { counts: words } = await counts()
    useWorktreesStore().worktrees = [{ path: '/a' }, { path: '/b' }] as WorktreeView[]
    expect(words.value.workContexts).toBeUndefined()
    expect(Object.keys(words.value)).not.toContain('worktrees')
  })

  it('die Filter der Seitenleiste wirken nicht auf die Zähler (Entscheidung 10)', async () => {
    const { counts: words, badges } = await counts()
    useSessionsStore().sessions = [session({ id: 'a', status: 'needs-you' }), session({ id: 'b', status: 'running' })]
    const before = words.value.workspace
    useSessionFilters().selection.status = ['running']
    expect(words.value.workspace).toEqual(before)
    expect(badges.value.workspace).toBe(1)
  })
})
