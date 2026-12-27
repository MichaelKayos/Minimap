<script setup lang="ts">
/**
 * Das Feld einer Absicht neben der Nachricht (native-agent-sessions/47, chatverlauf.md „Composer“): der sichtbare
 * Bezug, „Zur Nachricht“, bei Rückfrage und Bitte die Vorschau genau des Texts, der an die Session geht. Enter bedient
 * nur die beschriftete Aktion, Escape führt zur Nachricht; der Nachrichtenentwurf mit Anhängen ist dort unverändert.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useChatBridge } from '../../composables/use-chat-bridge'
import { useMessages } from '../../composables/use-i18n'
import { intentKey } from '../../sessions/composer-intent'
import { useComposerIntentStore } from '../../stores/composer-intent'

const props = defineProps<{ sessionId: SessionId }>()
const emit = defineEmits<{ leave: [] }>()
const t = useMessages()
const words = computed(() => t.value.nativeChat.intent)
const intents = useComposerIntentStore()
const bridge = useChatBridge()
const open = computed(() => intents.open[props.sessionId])
const kind = computed(() => open.value?.intent.kind ?? 'ask')
const text = computed({
  get: () => open.value?.text ?? '',
  set: (value: string) => intents.update(props.sessionId, { text: value, problem: undefined })
})
const typed = computed(() => kind.value === 'request' || text.value.trim() !== '')
const refusal = computed(() => open.value?.intent.refusal())
const released = computed(() => open.value?.intent.released?.(text.value))
const sending = ref(false)
const canAct = computed(() => typed.value && !refusal.value && !sending.value)
const field = useTemplateRef('field')
const action = useTemplateRef('action')

async function act(): Promise<void> {
  const current = open.value
  if (!current || !canAct.value) return
  // Im Moment der Aktion erneut prüfen: Die Fassung kann sich seit dem Öffnen geändert haben.
  const problem = current.intent.refusal()
  if (problem) return intents.update(props.sessionId, { problem })
  if (current.intent.kind === 'own') {
    current.intent.apply?.(current.text)
    intents.finish(props.sessionId)
    return emit('leave')
  }
  sending.value = true
  const sent = (await bridge?.sendText(current.intent.released?.(current.text) ?? current.text)) ?? false
  sending.value = false
  if (sent) {
    intents.finish(props.sessionId)
    emit('leave')
  } else intents.update(props.sessionId, { problem: words.value.failed })
}

function key(event: KeyboardEvent): void {
  const result = intentKey(event, canAct.value)
  // Enter auf einem Knopf drückt nur diesen Knopf.
  if (result === 'none' || (result !== 'leave' && !(event.target instanceof HTMLTextAreaElement))) return
  event.preventDefault()
  if (result === 'leave') emit('leave')
  else if (result === 'act') void act()
}

const focus = () => (kind.value === 'request' ? action.value : field.value)?.focus()
onMounted(focus)
/** Der Chat fokussiert das Feld der Absicht wie sonst das Nachrichtenfeld (native-agent-sessions/53). */
defineExpose({ focus })
</script>

<template>
  <form v-if="open" class="native-intent" @submit.prevent="act" @keydown="key">
    <div class="context">
      <span class="subject" dir="auto">{{ words.heading(words.kind[kind], open.intent.subject) }}</span>
      <button type="button" class="button quiet small" @click="emit('leave')">{{ words.toMessage }}</button>
    </div>
    <textarea
      v-if="kind !== 'request'"
      ref="field"
      v-model="text"
      rows="2"
      maxlength="2000"
      :aria-label="words.kind[kind]"
      :placeholder="words.placeholder[kind]"
    />
    <figure v-if="released" class="released">
      <figcaption>{{ words.released }}</figcaption>
      <blockquote dir="auto">{{ released }}</blockquote>
    </figure>
    <div class="actions">
      <span v-if="kind === 'own'" class="note">{{ words.localOnly }}</span>
      <span v-if="open.problem || refusal" class="note" role="status">{{ open.problem ?? refusal }}</span>
      <button ref="action" type="submit" class="button primary send" :disabled="!canAct">
        {{ words.act[kind] }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.native-intent {
  display: grid;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-m, 8px);
}

.context,
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.subject {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.actions {
  justify-content: flex-end;
}

.note,
figcaption {
  color: var(--muted);
  font-size: var(--text-s);
}

textarea {
  resize: vertical;
  font: inherit;
}

.released {
  margin: 0;
}

blockquote {
  margin: 2px 0 0;
  padding-inline-start: 8px;
  border-inline-start: 2px solid var(--border);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
