<script setup lang="ts">
/**
 * Die bestätigte Übergabe am Eingabefeld des neuen Chats (M15, Ticket 70; D22, D37): Stand, Zustand
 * als Wort und der Text zum Nachlesen, auch nach einem Neustart. Sie geht mit dem nächsten
 * ausdrücklich gesendeten Auftrag; nach einer Sperre erst nach neuer Prüfung oder ohne sie.
 */
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { continuationState } from '../../../../shared/work-contexts/continuations'
import { useMessages } from '../../composables/use-i18n'
import { blockWord } from '../../sessions/continuation'
import { useNativeContinuationStore } from '../../stores/native-continuation'
import { useWorkContextSessionsStore } from '../../stores/work-context-sessions'
import { useWorkContextsStore } from '../../stores/work-contexts'

const props = defineProps<{ sessionId: string; providerId: string; phase: string; viewOnly?: boolean }>()
const NativeContinuation = defineAsyncComponent(() => import('./NativeContinuation.vue'))
const messages = useMessages()
const t = computed(() => messages.value.nativeContinuation)
const store = useNativeContinuationStore()
const contexts = useWorkContextsStore()
const item = computed(() => store.of(props.sessionId))
const sessions = useWorkContextSessionsStore()
/** Der Stand der Übergabe wurde endgültig gelöscht (72): nur noch der Verweis, nie ein Name. */
const gone = computed(
  () => !item.value && sessions.deleted.some((ref) => ref.session === props.sessionId && ref.kind === 'continuation')
)
const state = computed(() => item.value && continuationState(item.value))
/** Noch zu entscheiden: bereit, gesperrt oder ungewiss; eine vorgemerkte oder übermittelte Übergabe ruht. */
const open = computed(() => !!state.value && state.value !== 'pending' && state.value !== 'sent')
const title = computed(() => contexts.contexts.find((entry) => entry.id === item.value?.contextId)?.title)
const word = computed(() => {
  const found = item.value
  if (!found || !state.value) return ''
  const status = t.value.states[state.value]
  return found.blocked && state.value === 'blocked' ? `${status} · ${blockWord(found.blocked, t.value)}` : status
})
// Versand und Antwort ändern den Ausgang im Hauptprozess: nach jedem Wechsel des Laufs neu lesen.
watch(
  () => props.phase,
  () => item.value && void store.load()
)
const checking = ref(false)
const busy = ref(false)
async function remove() {
  busy.value = true
  await store.drop(props.sessionId)
  busy.value = false
}
</script>
<template>
  <div v-if="item" class="continuation-draft" :class="state">
    <span class="line" role="status">
      <strong>{{ t.label }}</strong>
      <bdi v-if="title">{{ title }}</bdi>
      <span class="state">{{ word }}</span>
    </span>
    <details>
      <summary>{{ t.show }}</summary>
      <div class="text">{{ item.text }}</div>
    </details>
    <span v-if="open && !viewOnly" class="actions">
      <button
        v-if="state === 'blocked' || state === 'unclear'"
        type="button"
        class="button quiet recheck"
        :disabled="busy"
        @click="checking = true"
      >
        {{ t.recheck }}
      </button>
      <button type="button" class="button quiet remove" :disabled="busy" @click="remove">{{ t.remove }}</button>
    </span>
    <NativeContinuation
      v-if="checking"
      :source="item.source"
      :provider-id="providerId"
      :recheck="{ session: sessionId, contextId: item.contextId }"
      @close="checking = false"
    />
  </div>
  <div v-else-if="gone" class="continuation-draft gone">
    <span class="line" role="status">
      <strong>{{ t.label }}</strong>
      <span class="state">{{ messages.workContextDeletion.removed }}</span>
    </span>
  </div>
</template>
<style scoped>
.continuation-draft {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 8px;
  align-items: center;
  padding: 6px 9px;
  border-radius: var(--radius-m);
  background: var(--composer-control);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.line {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.state {
  color: var(--muted);
}
.blocked .state {
  color: var(--amber);
}
details {
  grid-column: 1 / -1;
  grid-row: 2;
}
summary {
  cursor: pointer;
  color: var(--muted);
  font-size: var(--text-s);
}
.text {
  max-height: 22vh;
  overflow: auto;
  white-space: pre-wrap;
  user-select: text;
  padding-top: 4px;
}
.actions {
  display: flex;
  gap: 4px;
  grid-column: 2;
  grid-row: 1;
}
</style>
