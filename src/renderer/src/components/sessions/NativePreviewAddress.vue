<script setup lang="ts">
import { computed } from 'vue'
import type { PreviewState, DevScript } from '../../../../shared/sessions/native-preview'
import { useMessages } from '../../composables/use-i18n'
import NativePreviewServer from './NativePreviewServer.vue'
const props = defineProps<{ state: PreviewState | undefined; busy: boolean; previous: string | undefined }>()
const emit = defineEmits<{ open: []; start: [script: DevScript]; stop: [] }>()
const address = defineModel<string>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeActions)
const openLabel = computed(() => (props.previous === address.value ? t.value.retry : t.value.open))
const detected = computed(() => {
  const match = props.state?.output.match(/http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d{1,5}\b/g)?.at(-1)
  return match && match !== address.value ? match : undefined
})
</script>
<template>
  <form @submit.prevent="emit('open')">
    <label>{{ t.url }}<input v-model="address" type="url" required :placeholder="t.example" /></label>
    <button class="button primary open-preview" :disabled="busy">
      {{ openLabel }}
    </button>
  </form>
  <p>{{ t.local }}</p>
  <button v-if="detected" class="button quiet" type="button" @click="address = detected">
    {{ t.use }} · {{ detected }}
  </button>
  <NativePreviewServer v-if="state" :state="state" :busy="busy" @start="emit('start', $event)" @stop="emit('stop')" />
</template>
<style scoped>
form {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
label {
  display: grid;
  gap: 6px;
  flex: 1 1 200px;
  min-width: 0;
}
input {
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
  padding: 7px 9px;
  border-radius: 6px;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--line);
  font: inherit;
}
p {
  margin: 0;
  color: var(--muted);
}
</style>
