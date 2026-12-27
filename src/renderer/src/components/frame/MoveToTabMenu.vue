<script setup lang="ts">
/**
 * „In Tab verschieben …“ (app-rahmen/100): die Ziele für ein Feld als Menü an ⋯, die offenen Workspace-Tabs außer
 * dem eigenen in der Folge der Leiste und zuletzt „Neuer Workspace-Tab“. Pfeiltasten, Pos1, Ende und Buchstaben
 * wandern, Enter wählt (`ContextMenu.vue`). Nach der Wahl steht das Ziel vorn, das Feld darin rechts neben dem aktiven,
 * und der Fokus kommt an sein ⋯ im neuen Tab; Esc und Tab geben ihn an ⋯ zurück, von dem das Menü kam.
 */
import { computed, nextTick, ref } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useTabNames } from '../../composables/use-tab-names'
import { tabTitle } from '../../frame/tab-bar'
import type { MenuItem } from '../../menus/menu-items'
import { useViewTabsStore } from '../../stores/view-tabs'
import ContextMenu from '../ui/ContextMenu.vue'

const props = defineProps<{ pane: PaneId; anchor: HTMLElement | null }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const viewTabs = useViewTabsStore()
const names = useTabNames()
const box = props.anchor?.getBoundingClientRect()
const at = { x: box ? box.right - 200 : 0, y: box ? box.bottom + 4 : 0 }
const shown = ref(true)
let moving: Promise<boolean> | undefined

const move = (tab?: number) => () => void (moving = viewTabs.moveToTab(props.pane, tab))

const items = computed<MenuItem[]>(() => {
  const targets = viewTabs.moveTargets(props.pane)
  const tabs = viewTabs.tabList.filter(({ id }) => targets.includes(id))
  return [
    ...tabs.map((tab) => ({ id: `move-tab-${tab.id}`, label: tabTitle(tab, t.value, names), run: move(tab.id) })),
    { id: 'move-tab-new', label: t.value.tabs.newTab, separated: tabs.length > 0, run: move() }
  ]
})

/** Das ⋯ des Felds im vorderen Tab, nicht in einem montierten dahinter (`inert`). */
function movedButton(): HTMLElement | undefined {
  const homes = [...document.querySelectorAll<HTMLElement>(`[data-pane="${props.pane}"]`)]
  return (
    homes.find((home) => !home.closest('[inert]'))?.querySelector<HTMLElement>('button.pane-more, button.more') ??
    undefined
  )
}

async function close(restoreFocus: boolean): Promise<void> {
  shown.value = false
  // Die Wahl läuft gleich nach dem Schließen (`ContextMenu.vue`); erst danach steht fest, wohin der Fokus geht.
  await nextTick()
  const moved = moving ? await moving : false
  emit('close')
  if (!restoreFocus) return
  await nextTick()
  const target = moved ? movedButton() : props.anchor
  target?.focus({ preventScroll: true })
}
</script>

<template>
  <Teleport to="body">
    <ContextMenu v-if="shown" :items="items" :x="at.x" :y="at.y" :label="t.tabs.moveTargets" @close="close" />
  </Teleport>
</template>
