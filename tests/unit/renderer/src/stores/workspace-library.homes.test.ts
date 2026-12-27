import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import type { WorkspaceLibrary } from '@src/shared/contract/workspace-library'
import { fakeApi } from '../../../api-module'
import { legacyEntry } from '../../../builders'

/**
 * Ein Zuhause über alle Tabs (app-rahmen/94, Entscheidung 3 mit der Entscheidung vom 22.12.2026): Zieht der Inhalt
 * eines gespeicherten Workspace in einen anderen um, steht sein Feld leer. Das ist keine Änderung des Nutzers; die
 * Bibliothek behält ihn in seinem Feld.
 */

const compact = '00000000-0000-4000-8000-000000000001'
const wide = '00000000-0000-4000-8000-000000000002'

const file = (path: string): StoredLayout['root'] => ({ kind: 'pane', content: { kind: 'file', path } })
const row = (children: StoredLayout['root'][], shares: number[], active = 0): StoredLayout => ({
  root: { kind: 'split', direction: 'row', children, shares },
  active
})
const compactLayout = row([file('f.md'), file('s.md')], [50, 50])
const wideLayout = row([file('f.md'), file('s.md'), file('breit.md')], [30, 30, 40])

async function setup(library: Partial<WorkspaceLibrary> = {}) {
  fakeApi().app.workspaceLibrary.mockResolvedValue({
    ok: true,
    library: { active: null, draft: null, presets: [], views: [], ...library }
  })
  fakeApi().app.layout.mockResolvedValue(legacyEntry({ root: { kind: 'pane' }, active: 0 }))
  fakeApi().app.missingFiles.mockResolvedValue([])
  fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
  useSessionsStore().sessions = []
  const workspace = useWorkspaceLibraryStore()
  const view = useViewStore()
  workspace.follow()
  await flushPromises()
  return { view, workspace }
}

/** „Review kompakt“ ist offen, dann öffnet „Review breit“ mit denselben Dateien: Sie ziehen um. */
async function movedOver() {
  const { view, workspace } = await setup({
    views: [
      { id: compact, name: 'Review kompakt', layout: compactLayout },
      { id: wide, name: 'Review breit', layout: wideLayout }
    ]
  })
  await workspace.openView(compact)
  const compactTab = useViewTabsStore().frontTab!.id
  await workspace.openView(wide)
  await flushPromises()
  expect(useViewTabsStore().tabs.list.find(({ id }) => id === compactTab)?.view).toMatchObject({
    layout: { root: { children: [{ kind: 'pane' }, { kind: 'pane' }] } }
  })
  expect(useViewTabsStore().paneOfFile('f.md')).toBeDefined()
  fakeApi().app.changeWorkspace.mockClear()
  return { view, workspace, compactTab }
}

const writesOf = (id: string) =>
  fakeApi().app.changeWorkspace.mock.calls.flatMap(([change]) =>
    change.kind === 'update-view' && change.id === id ? [change] : []
  )

beforeEach(() => setActivePinia(createPinia()))

describe('Inhalte, die in einen anderen Tab umzogen', () => {
  it('zurück im Tab des anderen Workspace schreibt nichts in die Bibliothek', async () => {
    const { workspace, compactTab } = await movedOver()
    expect(await useViewTabsStore().showTab(compactTab)).toBe(true)
    await flushPromises()
    expect(writesOf(compact)).toEqual([])
    expect(workspace.views.find(({ id }) => id === compact)?.layout).toEqual(compactLayout)
  })

  it('eine eigene Änderung dort merkt die Bibliothek, mit den umgezogenen Inhalten an ihrem Platz', async () => {
    const { workspace, compactTab } = await movedOver()
    await useViewTabsStore().showTab(compactTab)
    useViewPanesStore().takeShares([], [25, 75])
    await flushPromises()
    const expected = { ...compactLayout, root: { ...compactLayout.root, shares: [25, 75] } }
    expect(writesOf(compact)).toEqual([{ kind: 'update-view', id: compact, layout: expected }])
    expect(workspace.views.find(({ id }) => id === compact)?.layout).toEqual(expected)
  })

  it('zieht ein Feld aus dem Tab in einen anderen, merkt die Bibliothek das, obwohl der Tab dann hinten steht', async () => {
    const { workspace } = await setup({ views: [{ id: compact, name: 'Review kompakt', layout: compactLayout }] })
    await workspace.openView(compact)
    const compactTab = useViewTabsStore().frontTab!.id
    expect(await useViewTabsStore().newWorkspaceTab()).toBe(true)
    const target = useViewTabsStore().frontTab!.id
    await useViewTabsStore().showTab(compactTab)
    await flushPromises()
    fakeApi().app.changeWorkspace.mockClear()
    expect(await useViewTabsStore().moveToTab(useViewTabsStore().paneOfFile('f.md')!, target)).toBe(true)
    await flushPromises()
    expect(useViewTabsStore().frontTab!.id).toBe(target)
    const expected: StoredLayout = { root: file('s.md'), active: 0 }
    expect(writesOf(compact)).toEqual([{ kind: 'update-view', id: compact, layout: expected }])
  })
})
