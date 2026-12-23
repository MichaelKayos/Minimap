<script setup lang="ts">
/**
 * Die Kommunikationsleiste der Großansicht (agent-driven-interactions/18, Q56, bedienung.md „Einstieg und Rückkehr“):
 * eine Nachricht an die Session der Frage über denselben Sessionkanal wie der Composer des nativen Chats, kein zweiter
 * Schreiber und kein neuer Lauf. „Senden“ ist eine Rückfrage mit Bezug, „Überarbeiten lassen“ der ausdrückliche
 * Auftrag an genau die gezeigte Fassung (`baseVersion`). Beides trägt nur Name, ID, Fassung, Frage und Fundstelle.
 * Kann die Leiste nicht senden (Terminal-Session, Chat nicht offen, Auftrag läuft, neue Fassung), steht der Grund da.
 * Die Hauptaktion der Ansicht bleibt „Senden“ im Rahmen: Die Leiste hat keinen primären Knopf (DESIGN.md).
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { askMessage } from '../../interactions/chat-binding'
import { barRefusal, reviseMessage } from '../../interactions/feedback-view'
import { useChatChannelsStore } from '../../stores/chat-channels'
import { useInteractionFeedbackStore } from '../../stores/interaction-feedback'
import { useSessionsStore } from '../../stores/sessions'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const chat = computed(() => t.value.interactions.chat)
const feedback = useInteractionFeedbackStore()
const channels = useChatChannelsStore()
const sessions = useSessionsStore()
const draft = computed(() => feedback.bar[props.item.interactionId])
const text = computed({
  get: () => draft.value?.text ?? '',
  set: (value: string) => feedback.writeBar(props.item, value)
})
const channel = computed(() => channels.of(props.item.sessionId))
const kind = computed(() => {
  const session = sessions.sessions?.find((one) => one.id === props.item.sessionId)
  if (!session) return undefined
  return session.kind === 'native' ? ('native' as const) : ('terminal' as const)
})
/** Die Fassung, zu der der Text entstand; ohne Text die gezeigte. */
const seen = computed(() => draft.value?.version ?? props.item.version)
const refusal = computed(() =>
  barRefusal(
    props.item,
    seen.value,
    { kind: kind.value, state: channel.value?.state.value },
    {
      feedback: words.value,
      chat: chat.value
    }
  )
)
const sending = ref(false)
const result = ref<'sent' | 'failed'>()

/** Der Kanal, wenn die Leiste jetzt senden kann. */
const ready = computed(() => (refusal.value || sending.value ? undefined : channel.value))

/** Der Auftrag zur Überarbeitung oder die Rückfrage mit Bezug; eine leere Rückfrage gibt es nicht. */
function messageOf(revise: boolean): string | undefined {
  if (revise) return reviseMessage(words.value, props.item, text.value)
  return text.value.trim() ? askMessage(chat.value, props.item, text.value, draft.value?.place) : undefined
}

async function send(revise: boolean): Promise<void> {
  const target = ready.value
  const message = messageOf(revise)
  if (!target || message === undefined) return
  sending.value = true
  const sent = await target.sendText(message)
  sending.value = false
  result.value = sent ? 'sent' : 'failed'
  if (sent) feedback.clearBar(props.item.interactionId)
}
</script>

<template>
  <form class="bar" :aria-label="words.bar" data-test="bar" @submit.prevent="send(false)">
    <p v-if="draft?.place" class="place">
      <span dir="auto">{{ words.barPlace(draft.place) }}</span>
      <button type="button" class="button quiet small" @click="feedback.placeBar(item, undefined)">
        {{ words.barClearPlace }}
      </button>
    </p>
    <label class="visually-hidden" :for="`bar-${item.interactionId}`">{{ words.bar }}</label>
    <textarea
      :id="`bar-${item.interactionId}`"
      v-model="text"
      rows="1"
      maxlength="2000"
      :placeholder="words.bar"
      data-test="bar-text"
      @input="result = undefined"
    />
    <div class="row">
      <span v-if="refusal" class="reason" role="status" data-test="bar-reason">{{ refusal }}</span>
      <span v-else-if="result" class="reason" role="status" data-test="bar-result">{{
        result === 'sent' ? words.barSent : words.barFailed
      }}</span>
      <button
        type="button"
        class="button small"
        :disabled="!!refusal || sending"
        data-test="bar-revise"
        @click="send(true)"
      >
        {{ words.barRevise }}
      </button>
      <button type="submit" class="button small" :disabled="!!refusal || sending || !text.trim()" data-test="bar-send">
        {{ words.barSend }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.bar {
  display: grid;
  gap: 6px;
  min-width: 0;
}

textarea {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
}

.place,
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 0;
}

.row {
  justify-content: flex-end;
}

.reason {
  margin-inline-end: auto;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
