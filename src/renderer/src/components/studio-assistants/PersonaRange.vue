<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { PersonaRevision } from '../../../../shared/contract/personas'
defineProps<{ history: PersonaRevision[] }>()
const left = defineModel<number>('left', { required: true })
const right = defineModel<number>('right', { required: true })
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
</script>
<template>
  <div class="versions">
    <label
      >{{ words.from
      }}<select v-model="left" data-persona-from>
        <option v-for="(row, i) in history" :key="row.id" :value="i">v{{ i + 1 }}</option>
      </select></label
    >
    <label
      >{{ words.to
      }}<select v-model="right" data-persona-to>
        <option v-for="(row, i) in history" :key="row.id" :value="i">v{{ i + 1 }}</option>
      </select></label
    >
  </div>
</template>
<style scoped>
.versions {
  display: flex;
  gap: 12px;
  margin: 10px 0;
}
label {
  display: grid;
  gap: 4px;
  flex: 1;
}
</style>
