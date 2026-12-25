import type { Content } from '../frame/layout'
import { useViewOpenStore } from './view-open'
import { defineStore } from 'pinia'
import { computed, watch } from 'vue'
import type { GIT_BAR_SECTIONS, SettingValues } from '../../../shared/settings'
import { useEnvironmentStore } from './environment'
import { useSettingsStore } from './settings'
import { useDrawerStore } from './drawer'

/** Ein Abschnitt der Leiste, der sich zuklappen lässt. */
export type GitBarSection = (typeof GIT_BAR_SECTIONS)[number]

type Saved = SettingValues['gitBar'][string]

/** Git ist eine Ansicht der rechten Seitenleiste. Die Git-spezifische Auswahl bleibt je Ordner gespeichert. */
export const useGitBarStore = defineStore('git-bar', () => {
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  const drawer = useDrawerStore()
  const folder = computed(() => environment.environment?.path)
  const saved = computed<Partial<Saved>>(() => (folder.value ? settings.values.gitBar[folder.value] : undefined) ?? {})

  const open = computed(() => drawer.rightContent === 'git' && drawer.rightExpanded)
  const firstParent = computed(() => saved.value.firstParent ?? false)
  const collapsed = computed<readonly GitBarSection[]>(() => saved.value.collapsed ?? [])

  /** Merkt eine Änderung für den Ordner dieses Fensters; ohne Ordner nichts. */
  function update(change: Partial<Saved>): void {
    if (!folder.value) return
    const current: Saved = { open: false, width: null, firstParent: false, collapsed: [], ...saved.value }
    settings.set('gitBar', { ...settings.values.gitBar, [folder.value]: { ...current, ...change } })
  }

  watch(
    () => saved.value.open ?? false,
    (shown) => {
      if (shown) drawer.showGit()
      else drawer.dismissGit()
    },
    { immediate: true, flush: 'sync' }
  )
  watch(
    () => drawer.rightContent,
    (content) => {
      if (content === 'standard' && saved.value.open) update({ open: false })
    },
    { flush: 'sync' }
  )
  async function showInWorkspace(content: Extract<Content, { kind: 'gitDiff' | 'gitRemoteBranches' }>) {
    const shown = await useViewOpenStore().showOverlay(content)
    if (shown && drawer.rightDrawerVisible && open.value) {
      drawer.closeRightDrawer()
      drawer.focusWorkspace = true
    }
  }
  function toggle() {
    if (!folder.value) return
    if (open.value) close()
    else if (saved.value.open) drawer.showGit()
    else update({ open: true })
  }
  function close() {
    update({ open: false })
  }
  const setFirstParent = (next: boolean): void => update({ firstParent: next })
  function toggleSection(section: GitBarSection): void {
    const next = collapsed.value.includes(section)
      ? collapsed.value.filter((one) => one !== section)
      : [...collapsed.value, section]
    update({ collapsed: next })
  }

  return { showInWorkspace, open, firstParent, collapsed, toggle, close, setFirstParent, toggleSection }
})
