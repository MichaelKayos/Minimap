<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import { useNativeDecisions } from '../../stores/native-decisions'

const props = defineProps<{ snapshot: NativeSnapshot }>()
const store = useNativeDecisions()
const t = useMessages()
const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot : undefined))
const request = computed(() => active.value?.pending[0])
const binding = computed(() => JSON.stringify([active.value?.sessionId, active.value?.runId, request.value?.requestId]))
const text = ref('')
const sent = ref(false)
const failed = ref(false)
watch(binding, () => {
  sent.value = false
  failed.value = false
  text.value = ''
})
async function decide(decision: 'reply' | 'approve' | 'deny') {
  const state = active.value
  const item = request.value
  if (!state || !item || sent.value) return
  const { sessionId, runId } = state
  const { requestId, actionId, subject } = item
  const target = { sessionId, runId, requestId, actionId, subject }
  sent.value = true
  const key = binding.value
  const ok = await store.answer(
    decision === 'reply' ? { ...target, decision, text: text.value } : { ...target, decision }
  )
  if (key === binding.value) failed.value = !ok
}
</script>

<template>
  <section v-if="active && request" class="native-decision">
    <strong>{{ t.nativeDecision[request.kind] }}</strong>
    <div class="folder">{{ active.config.cwd }}</div>
    <pre>{{ request.subject }}</pre>
    <textarea
      v-if="request.kind === 'question'"
      v-model="text"
      :aria-label="t.nativeDecision.reply"
      :disabled="sent"
      maxlength="4096"
    />
    <div class="actions">
      <span v-if="sent" role="status">{{ failed ? t.nativeDecision.failed : t.nativeDecision.waiting }}</span>
      <button class="button" type="button" :disabled="sent" @click="decide('deny')">{{ t.nativeDecision.deny }}</button>
      <button
        v-if="request.kind === 'question'"
        type="button"
        class="button primary"
        :disabled="sent || !text.trim()"
        @click="decide('reply')"
      >
        {{ t.nativeDecision.reply }}
      </button>
      <button
        v-else-if="active.config.profile === 'approval'"
        type="button"
        class="button primary"
        :disabled="sent"
        @click="decide('approve')"
      >
        {{ t.nativeDecision.approve }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.native-decision {
  display: grid;
  min-width: 0;
  gap: 8px;
  padding: 12px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}
.folder,
pre {
  font: var(--text-m)/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
.folder {
  color: var(--muted);
}
pre {
  margin: 0;
  max-height: 12em;
  overflow: auto;
}
.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.actions span {
  margin-right: auto;
}
</style>
