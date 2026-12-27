<script setup lang="ts">
import { computed } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import { useHarnessMessages } from '../../composables/use-harness-messages'
defineProps<{ terminal: boolean }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const settings = useSettingsStore()
const keep = computed({
  get: () => settings.values.alwaysSaveLogs,
  set: (value: boolean) => settings.set('alwaysSaveLogs', value)
})
</script>
<template>
  <div class="preferences">
    <label><input v-model="keep" type="checkbox" aria-describedby="retention" />{{ c.alwaysSave }}</label>
    <details>
      <summary>{{ c.storage }}</summary>
      <p id="retention">{{ c.retention }} <span v-if="terminal">{{ c.transcript }}</span></p>
    </details>
  </div>
</template>
<style scoped>
.preferences {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
label,
summary {
  cursor: pointer;
}
summary,
p {
  color: var(--muted);
}
input {
  vertical-align: middle;
  margin: 0 6px 0 0;
}
p {
  max-width: 48ch;
  line-height: 1.55;
}
</style>
