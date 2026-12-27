<script setup lang="ts">
import { useProductMessages } from '../../../composables/use-product-messages'
defineProps<{
  backLabel?: string | undefined
  blocked: boolean
  busy: boolean
  status: string
  hasPast: boolean
  hasFuture: boolean
  project: boolean
  canSave: boolean
}>()
const emit = defineEmits<{ close: []; save: []; move: [direction: 'undo' | 'redo'] }>()
const t = useProductMessages()
</script>
<template>
  <header class="heading">
    <button class="button" type="button" @click="emit('close')" :disabled="blocked">
      ← {{ backLabel ?? t.close }}
    </button>
    <div class="save-tools">
      <span v-if="status" role="status">{{ status }}</span>
      <button v-if="hasPast" class="button" type="button" :disabled="busy" @click="emit('move', 'undo')">
        {{ t.undo }}
      </button>
      <button v-if="hasFuture" class="button" type="button" :disabled="busy" @click="emit('move', 'redo')">
        {{ t.redo }}
      </button>
      <button v-if="project" class="button primary" type="button" :disabled="!canSave" @click="emit('save')">
        {{ t.save }}
      </button>
    </div>
  </header>
</template>
<style scoped>
.heading,
.save-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.heading {
  position: sticky;
  top: 0;
  z-index: 2;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
}
.save-tools span {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
