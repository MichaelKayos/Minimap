<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import { useProjectMapMessages } from '../../composables/use-project-map-messages'
defineProps<{ count: number }>()
const emit = defineEmits<{ next: [] }>()
const list = defineModel<boolean>('list', { required: true })
const zoom = defineModel<'in' | 'out'>('zoom', { required: true })
const older = defineModel<boolean>('older', { required: true })
const t = useProjectMapMessages()
</script>
<template>
  <div class="actions">
    <button type="button" class="button" :aria-pressed="older" @click="older = !older">{{ t.older }}</button>
    <button
      type="button"
      class="button needs-you"
      :class="{ 'status-needs-you': count }"
      :disabled="!count"
      @click="emit('next')"
    >
      <span v-if="count" class="status-dot" />
      {{ count ? t.needsYou(count) : t.noneNeedsYou }}
      <kbd>N</kbd>
    </button>
    <div v-if="!list" class="segmented" role="group" :aria-label="t.zoom.label">
      <button type="button" :aria-pressed="zoom === 'out'" @click="zoom = 'out'">{{ t.zoom.out }}</button>
      <button type="button" :aria-pressed="zoom === 'in'" @click="zoom = 'in'">{{ t.zoom.in }}</button>
    </div>
    <div class="segmented" role="group" :aria-label="t.title">
      <button type="button" :aria-pressed="!list" @click="list = false">
        <AppIcon name="layers" class="small" /> {{ t.views.map }}
      </button>
      <button type="button" :aria-pressed="list" @click="list = true">
        <AppIcon name="list" class="small" /> {{ t.views.list }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.needs-you kbd {
  margin-inline-start: 2px;
}
.needs-you.status-needs-you {
  border-color: var(--amber-line);
}
</style>
