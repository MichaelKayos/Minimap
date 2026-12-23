import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { providePluginSlots } from '@src/renderer/src/plugins'

it('zeigt beim Andocken nach dem Schließen von Git im Studio das gewählte Terminal', async () => {
  fakeApi()
  setActivePinia(createPinia())
  providePluginSlots()
  useEnvironmentStore().environment = { name: 'demo', path: '/projekte/demo' }
  const drawer = useDrawerStore()
  const notes = useStudioNotesStore()
  useSidebarStore().windowWidth = 1030
  useSidebarStore().setCollapsed(true)
  await useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
  notes.sidebarTab = 'notes'
  useGitBarStore().toggle()
  drawer.toggleRight()
  expect(drawer.rightExpanded).toBe(false)
  const shell = useShellsStore().create()
  useRightSidebarStore().showShell(shell)
  expect(notes.inSidebar).toBe(true)
  expect(notes.sidebarTab).toBe('chat')
  expect(drawer.rightContent).toBe('standard')
  expect(useRightSidebarStore().shellId).toBe(shell)
})
