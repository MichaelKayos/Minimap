<script setup lang="ts">
import { ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useShellMenu } from '../../composables/use-shell-menu'
import { useShellsStore } from '../../stores/shells'
import ContextMenu from '../ui/ContextMenu.vue'

const shells = useShellsStore()
const items = useShellMenu()
const t = useMessages()
const menu = ref<{ id: string; x: number; y: number; opener: HTMLElement | null }>()

function openAt(event: MouseEvent, id: string, opener: HTMLElement | null): void {
  menu.value = { id, x: event.clientX, y: event.clientY, opener }
}

function close(restoreFocus: boolean): void {
  if (restoreFocus) menu.value?.opener?.focus({ preventScroll: true })
  menu.value = undefined
}

defineExpose({ openAt })
</script>

<template>
  <Teleport v-if="menu" to="body">
    <ContextMenu
      :items="items(menu.id)"
      :x="menu.x"
      :y="menu.y"
      :label="t.sidebar.menuLabel(shells.titleOf(menu.id))"
      @close="close"
    />
  </Teleport>
</template>
