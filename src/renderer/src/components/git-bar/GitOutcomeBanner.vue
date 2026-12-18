<script setup lang="ts">
/**
 * Fehlermeldung einer Git-Aktion als Wort mit optionaler Git-Zeile und
 * Schließen-Knopf (git-integration/10, 11).
 */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

withDefaults(
  defineProps<{
    word: string
    detail?: string | undefined
    role?: 'status' | 'alert'
  }>(),
  { detail: undefined, role: 'status' }
)

const emit = defineEmits<{ dismiss: [] }>()
const t = useMessages()
</script>

<template>
  <div class="outcome" :role="role">
    <div class="outcome-body">
      <span class="outcome-word">{{ word }}</span>
      <span v-if="detail" class="outcome-detail">{{ detail }}</span>
    </div>
    <button
      type="button"
      class="icon-button outcome-dismiss"
      :aria-label="t.gitSync.dismiss"
      :title="t.gitSync.dismiss"
      @click="emit('dismiss')"
    >
      <AppIcon name="close" />
    </button>
  </div>
</template>

<style scoped>
.outcome {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 6px 8px;
  color: var(--red);
  background: var(--hover);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
}

.outcome-body {
  flex: 1 1 auto;
  min-width: 0;
}

.outcome-word {
  display: block;
  font-weight: 600;
}

.outcome-detail {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-family: var(--mono);
  overflow-wrap: anywhere;
}

.outcome-dismiss {
  flex: none;
  width: 20px;
  height: 20px;
}
</style>
