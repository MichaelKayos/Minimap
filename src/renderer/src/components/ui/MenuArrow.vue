<script setup lang="ts">
/** Der Pfeil neben dem Hauptknopf einer `.split-button`; er öffnet ein Menü (`ContextMenu`) und holt den Fokus zurück. */
import { useTemplateRef } from 'vue'
import { useButtonMenu } from '../../composables/use-button-menu'
import type { MenuItem } from '../../menus/menu-items'
import AppIcon from './AppIcon.vue'
import ContextMenu from './ContextMenu.vue'

defineProps<{ items: MenuItem[]; label: string; disabled?: boolean }>()
const button = useTemplateRef('button')
const { at, toggle, close } = useButtonMenu(button)
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button primary split-arrow"
    :aria-label="label"
    :title="label"
    aria-haspopup="menu"
    :aria-expanded="!!at"
    :disabled="disabled"
    @pointerdown.stop
    @click="toggle"
  >
    <AppIcon name="down" />
  </button>
  <Teleport to="body">
    <ContextMenu v-if="at" :items="items" :x="at.x" :y="at.y" :label="label" @close="close" />
  </Teleport>
</template>
