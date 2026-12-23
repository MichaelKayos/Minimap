<script setup lang="ts">
/** Eine Fassung in der Versionshistorie (agent-driven-interactions/17): Nummer, Zeit, Herkunft und ihre Aktionen. */
import { computed } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  entry: { version: number; savedAt: number; current: boolean; restoredFrom?: number }
  restorable: boolean
}>()
const emit = defineEmits<{ compare: []; restore: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.versions)
const saved = computed(() =>
  new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(props.entry.savedAt)
)
</script>

<template>
  <li class="version-row">
    <div class="version-part">
      <strong>{{ words.entry(entry.version) }}</strong>
      <span v-if="entry.current">{{ words.current }}</span>
      <span class="muted">{{ saved }}</span>
      <span v-if="entry.restoredFrom" class="muted">{{ words.restoredFrom(entry.restoredFrom) }}</span>
    </div>
    <div v-if="!entry.current" class="version-part">
      <button type="button" class="button quiet" data-test="version-compare" @click="emit('compare')">
        {{ words.compare }}
      </button>
      <button v-if="restorable" type="button" class="button" data-test="version-restore" @click="emit('restore')">
        {{ words.restore }}
      </button>
    </div>
  </li>
</template>

<style scoped>
.version-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.version-part {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
}
</style>
