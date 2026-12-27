<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ version: string; text: string; busy: boolean }>()
const emit = defineEmits<{ restore: []; remove: [] }>()
const t = useMessages()
const labels = computed(() => t.value.files.history)
const deleting = ref(false)
/** Auch bei langen, anfangs gleichen Fassungen die erste Abweichung benennen. */
const difference = computed(() => {
  const saved = props.version
  if (saved === props.text) return undefined
  let line = 1
  for (let i = 0; i < saved.length && saved[i] === props.text[i]; i++) if (saved[i] === '\n') line++
  return line
})
</script>
<template>
  <p v-if="difference">{{ labels.firstChange(difference) }}</p>
  <div class="comparison">
    <section>
      <strong>{{ labels.saved }}</strong>
      <pre tabindex="0">{{ version }}</pre>
    </section>
    <section>
      <strong>{{ labels.current }}</strong>
      <pre tabindex="0">{{ text }}</pre>
    </section>
  </div>
  <p>{{ version === text ? labels.identical : labels.safety }}</p>
  <div v-if="!deleting" class="actions">
    <button type="button" class="button version-delete" :disabled="busy" @click="deleting = true">
      {{ labels.remove }}
    </button>
    <button
      type="button"
      class="button primary version-restore"
      :disabled="busy || version === text"
      @click="emit('restore')"
    >
      {{ labels.restore }}
    </button>
  </div>
  <div v-else class="actions">
    <span>{{ labels.confirm }}</span>
    <button type="button" class="button" @click="deleting = false">{{ t.files.editing.cancel }}</button>
    <button
      type="button"
      class="button danger confirm-remove"
      @click="
        deleting = false;
        emit('remove')
      "
    >
      {{ labels.remove }}
    </button>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
p {
  margin: 0 0 10px;
}
.comparison {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 10px;
}
.comparison section {
  min-width: 0;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding: 10px;
  background: var(--base);
  height: 22vh;
  overflow: auto;
  font: var(--text-s)/1.6 var(--mono);
}
</style>
