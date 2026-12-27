<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PreviewState, DevScript } from '../../../../shared/sessions/native-preview'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ state: PreviewState; busy: boolean }>()
const emit = defineEmits<{ start: [script: DevScript]; stop: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeActions)
const selected = ref(props.state.scripts[0]?.id)
const script = computed(() => props.state.scripts.find((item) => item.id === selected.value))
const confirm = ref(false)
const running = computed(() => ['running', 'starting'].includes(props.state.server))
function start() {
  if (script.value) emit('start', script.value)
  confirm.value = false
}
</script>
<template>
  <section>
    <div class="row"><strong>{{ t.scripts }}</strong><span role="status">{{ t[state.server] }}</span></div>
    <code>{{ state.cwd }}</code>
    <template v-if="running">
      <p>{{ t.serverHint }}</p>
      <button class="button stop-preview" type="button" :disabled="busy" @click="emit('stop')">{{ t.stop }}</button>
    </template>
    <template v-else-if="script">
      <div class="row">
        <select v-model="selected" :aria-label="t.scripts" :disabled="busy || confirm">
          <option v-for="item of state.scripts" :key="item.id" :value="item.id">{{ t.command(item.id) }}</option>
        </select>
        <button v-if="!confirm" class="button start-preview" type="button" :disabled="busy" @click="confirm = true">
          {{ t.start }}
        </button>
      </div>
      <code>{{ script.command }}</code>
      <template v-if="confirm"
        ><p>{{ t.confirm }}</p>
        <div class="row">
          <button type="button" class="button" @click="confirm = false">{{ t.cancel }}</button
          ><button type="button" class="button primary confirm-preview" @click="start">{{ t.start }}</button>
        </div></template
      >
    </template>
    <p v-else>{{ t.unknown }}</p>
  </section>
</template>
<style scoped>
section {
  border-top: 1px solid var(--line);
  padding-top: 14px;
  display: grid;
  gap: 8px;
  min-width: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
select {
  max-width: 100%;
}
code,
p,
span {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  color: var(--muted);
  margin: 0;
}
button {
  justify-self: start;
}
</style>
