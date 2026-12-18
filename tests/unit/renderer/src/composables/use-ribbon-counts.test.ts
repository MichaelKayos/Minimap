import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { useRibbonCounts } from '@src/renderer/src/composables/use-ribbon-counts'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import type { WorktreeView } from '@src/shared/git/worktrees'

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

/** Hängt das Composable in eine Komponente mit Pinia und Fake-API und gibt seine Werte zurück. */
async function counts() {
  let result: ReturnType<typeof useRibbonCounts> | undefined
  const Probe = defineComponent({
    setup() {
      result = useRibbonCounts()
      return () => h('span')
    }
  })
  const { wrapper } = mountWithApp(Probe)
  unmount = () => wrapper.unmount()
  await flushPromises()
  return result!
}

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

  it('Worktrees als bloße Zahl, die nicht in den Namen des Knopfs gehört; 0 zeigt nichts', async () => {
    const { counts: words } = await counts()
    expect(words.value.worktrees).toBeUndefined()
    useWorktreesStore().worktrees = [{ path: '/a' }, { path: '/b' }] as WorktreeView[]
    expect(words.value.worktrees).toEqual({ text: '2', spoken: false })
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
