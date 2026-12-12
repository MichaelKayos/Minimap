<script setup lang="ts">
import { computed, ref, watch, useTemplateRef } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useOverlaysStore } from '../../stores/overlays'
import { useMessages } from '../../composables/use-i18n'
import { useNativeDecisions } from '../../stores/native-decisions'

const props = defineProps<{ snapshot: NativeSnapshot }>()
const store = useNativeDecisions()
const t = useMessages()
const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot : undefined))
const request = computed(() => active.value?.pending[0])
const binding = computed(() => JSON.stringify([active.value?.sessionId, active.value?.runId, request.value?.requestId]))
const text = ref('')
const card = useTemplateRef('card')
const overlays = useOverlaysStore()
const expired = ref(false)
const sent = ref(false)
const failed = ref(false)
watch(
  binding,
  (_now, before, onCleanup) => {
    if (before && !overlays.covered) card.value?.focus({ preventScroll: true })
    const deadline = request.value?.deadline
    expired.value = deadline !== undefined && deadline <= Date.now()
    if (deadline !== undefined && !expired.value && deadline - Date.now() < 2147483647) {
      const timer = setTimeout(() => {
        expired.value = true
      }, deadline - Date.now())
      onCleanup(() => clearTimeout(timer))
    }
    sent.value = false
    failed.value = false
    text.value = ''
  },
  { immediate: true, flush: 'post' }
)
async function decide(decision: 'reply' | 'approve' | 'deny') {
  const state = active.value
  const item = request.value
  if (!state || !item || sent.value || expired.value) return
  if (item.deadline !== undefined && item.deadline <= Date.now()) {
    expired.value = true
    return
  }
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
  <section
    v-if="active && request"
    ref="card"
    tabindex="-1"
    class="native-decision"
    :aria-label="t.nativeDecision[request.kind]"
  >
    <strong>{{ t.nativeDecision[request.kind] }}</strong>
    <div class="folder">{{ active.config.cwd }}</div>
    <div>
      {{ active.config.model }} · {{ active.config.effort ?? t.nativeOptions.unknown }} ·
      {{ t.nativeOptions.profiles[active.config.profile] }}
    </div>
    <pre>{{ request.subject }}</pre>
    <span v-if="request.kind !== 'question'">{{ t.nativeOptions.single }}</span>
    <select
      v-if="request.kind === 'question' && request.choices"
      v-model="text"
      :aria-label="t.nativeDecision.reply"
      :disabled="sent || expired"
    >
      <option disabled value="">{{ t.nativeOptions.choose }}</option>
      <option v-for="choice in request.choices" :key="choice" :value="choice">{{ choice }}</option>
    </select>
    <textarea
      v-else-if="request.kind === 'question'"
      v-model="text"
      :aria-label="t.nativeDecision.reply"
      :disabled="sent || expired"
      maxlength="4096"
    />
    <div class="actions" @keydown.enter.capture="$event.repeat && $event.preventDefault()">
      <span v-if="expired" role="status">{{ t.nativeOptions.expired }}</span
      ><span v-else-if="sent" role="status">{{ failed ? t.nativeDecision.failed : t.nativeDecision.waiting }}</span>
      <button class="button" type="button" :disabled="sent || expired" @click="decide('deny')">
        {{ t.nativeDecision.deny }}
      </button>
      <button
        v-if="request.kind === 'question'"
        type="button"
        class="button primary"
        :disabled="sent || expired || !text.trim()"
        @click="decide('reply')"
      >
        {{ t.nativeDecision.reply }}
      </button>
      <button
        v-else-if="active.config.profile === 'approval'"
        type="button"
        class="button primary"
        :disabled="sent || expired"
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
  overflow-wrap: anywhere;
  grid-template-columns: minmax(0, 1fr);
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
