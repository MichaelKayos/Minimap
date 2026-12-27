import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import type { WorkspaceLibrary } from '@src/shared/contract/workspace-library'
import { fakeApi } from '../../../api-module'
import { legacyEntry } from '../../../builders'

const first = '00000000-0000-4000-8000-000000000001'
const presetId = '00000000-0000-4000-8000-000000000003'
const unnamed: StoredLayout = { root: { kind: 'pane', content: { kind: 'file', path: 'arbeit.md' } }, active: 0 }
const geometry: StoredLayout = {
  root: { kind: 'split', direction: 'row', children: [{ kind: 'pane' }, { kind: 'pane' }], shares: [37, 63] },
  active: 0,
  durable: true
}

async function setup(library: Partial<WorkspaceLibrary> = {}) {
  fakeApi().app.workspaceLibrary.mockResolvedValue({
    ok: true,
    library: { active: null, draft: null, presets: [], views: [], ...library }
  })
  fakeApi().app.layout.mockResolvedValue(legacyEntry(unnamed))
  fakeApi().app.missingFiles.mockResolvedValue([])
  fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
  useSessionsStore().sessions = []
  const workspace = useWorkspaceLibraryStore()
  workspace.follow()
  await flushPromises()
  return { workspace }
}

beforeEach(() => setActivePinia(createPinia()))

describe('Vorlagen in mehreren Ordnerfenstern (app-rahmen/60)', () => {
  it('lädt Vorlagen erneut, ohne die Ansichten oder die aktive ID zu ändern', async () => {
    const saved = { id: first, name: 'Erste Ansicht', layout: unnamed }
    const template = { id: presetId, name: 'In anderem Fenster gespeichert', layout: geometry }
    const { workspace } = await setup({ active: first, views: [saved] })
    fakeApi().app.workspaceLibrary.mockResolvedValue({
      ok: true,
      library: { active: null, draft: null, views: [], presets: [template] }
    })
    await workspace.refreshPresets()
    expect(workspace.presets).toEqual([template])
    expect(workspace.views).toEqual([saved])
    expect(workspace.activeId).toBe(first)
  })

  it('ignoriert eine verspätete Antwort nach einem lokalen Speichern', async () => {
    const { workspace } = await setup()
    type Reading = Awaited<ReturnType<ReturnType<typeof fakeApi>['app']['workspaceLibrary']>>
    let respond: (reading: Reading) => void = () => {}
    fakeApi().app.workspaceLibrary.mockReturnValue(new Promise((resolve) => (respond = resolve)))
    const stale = workspace.refreshPresets()
    expect(await workspace.createPreset('Neue Vorlage', geometry)).toEqual({ ok: true })
    respond({ ok: true, library: { active: null, draft: null, views: [], presets: [] } })
    await stale
    expect(workspace.presets.map(({ name }) => name)).toEqual(['Neue Vorlage'])
  })
})
