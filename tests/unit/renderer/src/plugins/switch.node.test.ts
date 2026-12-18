import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { pluginWindowCommands } from '@src/renderer/src/plugins'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewStore } from '@src/renderer/src/stores/view'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Renderer-Teile mit dem Schalter der Liste (erweiterungen/07, Q11)', () => {
  it('geht eine Erweiterung aus, schließt ihre offene Seite zum Raster, und ihr Befehl tut nichts mehr', async () => {
    const view = useViewStore()
    // Die Übergänge der Ansicht sind geplant: warten, bis die Seite steht.
    const pageIs = (page: string | undefined) => vi.waitFor(() => expect(view.page).toBe(page))
    const owner = effectScope()
    const commands = owner.run(() => pluginWindowCommands())!
    commands['system-monitor']?.()
    await pageIs('monitor')

    usePluginStates().setEnabled('system-monitor', false)
    await nextTick()
    await pageIs(undefined)
    commands['system-monitor']?.()
    await nextTick()
    expect(view.page).toBeUndefined()

    usePluginStates().setEnabled('system-monitor', true)
    await nextTick()
    commands['system-monitor']?.()
    await pageIs('monitor')
    owner.stop()
  })

  it('geht die Canvas aus, schließen ihre offenen Felder mit einem Hinweis als Wort (erweiterungen/08)', async () => {
    const view = useViewStore()
    const owner = effectScope()
    owner.run(() => pluginWindowCommands())
    await view.showFile('board.canvas')
    await view.showFileBeside('notizen.md')
    await vi.waitFor(() => expect(view.paneOfFile('board.canvas')).toBeDefined())
    await vi.waitFor(() => expect(view.paneOfFile('notizen.md')).toBeDefined())

    usePluginStates().setEnabled('canvas', false)
    await nextTick()
    await vi.waitFor(() => expect(view.paneOfFile('board.canvas')).toBeUndefined())
    expect(view.paneOfFile('notizen.md')).toBeDefined()
    expect(useNoticesStore().notice?.text).toBe('Canvas ist aus: Felder geschlossen')
    owner.stop()
  })

  it('gehen die Worktrees aus, schließt eine offene Ansicht eines Worktrees zum Raster; Sessions bleiben (erweiterungen/08)', async () => {
    const view = useViewStore()
    const owner = effectScope()
    owner.run(() => pluginWindowCommands())
    await view.navigate([{ type: 'park' }, { type: 'worktree', path: '/repo.worktrees/karte' }])
    await vi.waitFor(() => expect(view.overviewWorktree).toEqual({ path: '/repo.worktrees/karte' }))

    usePluginStates().setEnabled('worktrees', false)
    await nextTick()
    await vi.waitFor(() => expect(view.overviewWorktree).toBeUndefined())
    expect(view.view.kind).toBe('grid')
    owner.stop()
  })
})
