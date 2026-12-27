<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { fileMention } from '../../terminal/mention'
import MovePaneDialog from '../frame/MovePaneDialog.vue'
import MoveToTabMenu from '../frame/MoveToTabMenu.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ path: string; pane: PaneId }>()
const emit = defineEmits<{ reload: [] }>()
const t = useMessages()
const menu = useEntryMenuStore()
const button = useTemplateRef('button')
const moving = ref(false)
/** „In Tab verschieben …“ zeigt seine Ziele an ⋯ (app-rahmen/100). */
const tabMoving = ref(false)

function open(): void {
  menu.showEntryMenu(props.path, fileMention(props.path), false, {
    pane: props.pane,
    movePane: () => (moving.value = true),
    moveToTab: () => (tabMoving.value = true),
    reload: () => emit('reload')
  })
}

function closeMove(): void {
  moving.value = false
  void nextTick(() => button.value?.focus({ preventScroll: true }))
}
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button quiet square more"
    :title="t.files.preview.more"
    :aria-label="t.files.preview.more"
    aria-haspopup="menu"
    @click="open"
  >
    <AppIcon name="more" />
    <MoveToTabMenu v-if="tabMoving" :pane="pane" :anchor="button" @close="tabMoving = false" />
    <Teleport v-if="moving" to="body">
      <MovePaneDialog :pane="pane" @close="closeMove" />
    </Teleport>
  </button>
</template>
