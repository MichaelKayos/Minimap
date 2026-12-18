<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
defineProps<{ raw: Record<string, unknown> }>()
defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
</script>
<template>
  <label class="field"
    ><span class="caption">{{ raw['kind'] === 'timer' ? l.minutes : l.every }}</span>
    <input
      type="number"
      min="1"
      max="525600"
      :value="raw['minutes']"
      @change="$emit('patch', { minutes: ($event.target as HTMLInputElement).valueAsNumber })"
  /></label>
  <template v-if="raw['kind'] === 'schedule'">
    <label class="field"
      ><span class="caption">{{ l.missed }}</span>
      <select :value="raw['missed']" @change="$emit('patch', { missed: ($event.target as HTMLSelectElement).value })">
        <option v-for="option in ['ask', 'skip', 'latest', 'bounded'] as const" :key="option" :value="option">
          {{ l[option] }}
        </option>
      </select></label
    >
    <label class="field" v-if="raw['missed'] === 'bounded' || raw['missed'] === 'ask'"
      ><span class="caption">{{ l.limit }}</span
      ><input
        type="number"
        min="1"
        max="100"
        :value="raw['limit']"
        @change="$emit('patch', { limit: ($event.target as HTMLInputElement).valueAsNumber })"
    /></label>
  </template>
</template>
