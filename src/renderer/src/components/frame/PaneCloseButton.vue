<script setup lang="ts">
import { computed } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ pane?: PaneId | undefined; showClose: boolean }>()
const emit = defineEmits<{ close: [] }>()
const view = useViewStore()
const t = useMessages()
const locked = computed(() => view.isPaneLocked(props.pane))
const clears = computed(() => !!view.layout?.fixed && !!view.contentOf(props.pane))
const label = computed(() => {
  const words = t.value.environment.pane
  if (locked.value) return words.unlock
  return clears.value ? words.clear : words.close
})

function click(): void {
  if (locked.value && props.pane !== undefined) view.setPaneLocked(props.pane, false)
  else emit('close')
}
</script>

<template>
  <button
    v-if="locked || showClose || clears"
    type="button"
    class="button"
    :class="locked ? 'unlock-pane' : 'close-pane'"
    data-closes-pane
    :title="label"
    :aria-label="label"
    @click="click"
  >
    <AppIcon v-if="locked" name="lock" class="small" />
    <svg v-else class="line-icon small" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
  </button>
</template>
