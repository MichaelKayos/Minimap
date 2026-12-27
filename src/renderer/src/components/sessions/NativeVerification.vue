<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PreviewAgent } from '../../../../shared/sessions/native-preview'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeChatStore, type Draft } from '../../stores/native-chat'
import { useNativePreview } from '../../stores/native-preview'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ agent: PreviewAgent; snapshot: NativeSnapshot; draft: Draft; hidden: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeDesk)
const goal = ref('')
const chat = useNativeChatStore()
const preview = useNativePreview()
const pending = ref(false)
const outcome = ref<'done' | 'failed' | 'budget'>()
const disabled = computed(
  () =>
    props.hidden ||
    pending.value ||
    props.snapshot.phase !== 'free' ||
    !props.draft.options ||
    !!props.draft.queue.items.length ||
    !goal.value.trim()
)
async function stop() {
  await preview.request(props.snapshot.sessionId, { kind: 'revoke' })
  emit('refresh')
}
watch(
  () => props.hidden,
  (hidden) => {
    if (hidden) void stop()
  }
)
async function run() {
  const options = props.draft.options
  if (disabled.value || !options) return
  pending.value = true
  outcome.value = undefined
  try {
    const { sessionId, sequence } = props.snapshot
    const { model, effort } = options
    const result = await chat.verifyPreview({
      sessionId,
      sequence,
      model,
      effort,
      grantId: props.agent.grantId,
      goal: goal.value.trim()
    })
    outcome.value = 'value' in result ? result.value : 'failed'
  } catch {
    outcome.value = 'failed'
  } finally {
    pending.value = false
    emit('refresh')
  }
}
</script>
<template>
  <section class="verification">
    <p>{{ t.consent }}</p>
    <form @submit.prevent="run">
      <input v-model="goal" :aria-label="t.goal" :placeholder="t.goal" maxlength="2000" :disabled="pending" />
      <button v-if="pending" class="button" type="button" @click="stop">{{ t.stop }}</button>
      <button v-else type="submit" class="button primary" :disabled="disabled">{{ t.verify }}</button>
    </form>
    <p v-if="pending" role="status">{{ t.checking }}</p>
    <p v-else-if="outcome" role="status">{{ t[outcome] }}</p>
  </section>
</template>
<style scoped>
.verification {
  font-size: var(--text-s);
  padding: 4px 8px;
  flex: none;
}
form {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
p {
  margin: 0 0 6px;
  color: var(--muted);
}
input {
  min-width: 0;
  flex: 1 1 175px;
}
</style>
