import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useProjectStart } from '@src/renderer/src/composables/use-project-start'
import { useProjectStartStore } from '@src/renderer/src/stores/project-start'

enableAutoUnmount(afterEach)

function begin() {
  let restore!: () => void
  const kept = new Promise<boolean>((resolve) => {
    restore = () => resolve(true)
  })
  const component = defineComponent({
    setup() {
      const { background } = useProjectStart(() => kept)
      return () => h('button', { onClick: background })
    }
  })
  const { wrapper, api, pinia } = mountWithApp(component, {
    api: {
      sessions: { list: async () => ({ revision: 1, sessions: [] }) },
      app: { workspaceLibrary: async () => ({ ok: false, reason: 'io' }) }
    }
  })
  return { wrapper, api, restore, project: useProjectStartStore(pinia) }
}

it('startet die Schritte in Reihenfolge und setzt mit eingeschränktem Arbeitsbereich fort', async () => {
  const { api, project, restore } = begin()
  expect(project.current?.id).toBe('shells')
  expect(api.sessions.list).not.toHaveBeenCalled()
  restore()
  await flushPromises()
  expect(api.sessions.list).toHaveBeenCalledBefore(api.app.workspaceLibrary)
  expect(api.app.workspaceLibrary).toHaveBeenCalledBefore(api.explorer.showFolders)
  expect(project.current?.id).toBe('files')
  api.emit('explorer.listing', { revision: 1, folder: '', entries: [] })
  await flushPromises()
  expect(project.rows.map((row) => row.state)).toEqual(['done', 'done', 'done', 'limited', 'done'])
  expect(project.current).toBeUndefined()
})
it('lässt einen langsamen Schritt im Hintergrund abschließen', async () => {
  const { wrapper, project, api, restore } = begin()
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(project.hidden).toBe(true)
  expect(api.explorer.showFolders).toHaveBeenCalledOnce()
  restore()
  await flushPromises()
  expect(project.rows.find((row) => row.id === 'shells')?.state).toBe('done')
})
it('beginnt nach dem Schließen keine weiteren Schritte', async () => {
  const { wrapper, restore, api } = begin()
  wrapper.unmount()
  restore()
  await flushPromises()
  expect(api.sessions.list).not.toHaveBeenCalled()
})
