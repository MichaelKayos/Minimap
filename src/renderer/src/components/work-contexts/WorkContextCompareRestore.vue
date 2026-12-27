<script setup lang="ts">
/**
 * Die erste Fassung eines Vergleichs wiederherstellen (M15, Ticket 56): ganz oder einen Abschnitt.
 * Es entsteht eine neue Version; der Vergleich (`WorkContextCompare.vue`) entscheidet, ob es geht.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  sections: readonly { key: string; name: string }[]
  /** Die Beschriftung der Fassung, die wiederhergestellt wird. */
  version: string
  restoring: boolean
}>()
const scope = defineModel<string>({ required: true })
const emit = defineEmits<{ restore: [] }>()

const t = useMessages()
const text = computed(() => t.value.workContextVersions)
const label = computed(() => (props.restoring ? text.value.restoring : text.value.restoreVersion(props.version)))
</script>

<template>
  <div class="restore">
    <label class="scope">
      <span class="caption">{{ text.scope }}</span>
      <select v-model="scope">
        <option value="">{{ text.whole }}</option>
        <option v-for="section in sections" :key="section.key" :value="section.key">{{ section.name }}</option>
      </select>
    </label>
    <button type="button" class="button primary restore-scope" :disabled="restoring" @click="emit('restore')">
      {{ label }}
    </button>
  </div>
</template>

<style scoped>
.restore {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: end;
}

.scope {
  display: grid;
  gap: 4px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
