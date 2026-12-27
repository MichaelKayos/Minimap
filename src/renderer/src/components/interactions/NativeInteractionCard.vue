<script setup lang="ts">
/**
 * Eine Interaktion im nativen Chat (native-agent-sessions/47, chatverlauf.md „Lokale Interaktion“): dieselbe Frage,
 * Fassung, Auswahl und derselbe eigene Entwurf wie in der Übersicht, aus demselben Store. Senden, Ablehnen und die
 * eigene Antwort gehen gebunden an die gezeigte Fassung über den Hauptprozess; „Eigene Antwort“ und „Rückfrage“ öffnen
 * eine Absicht im Composer, der Nachrichtenentwurf bleibt. Die Großansicht ist freiwillig und führt zurück.
 * Ein Kurztyp zeigt hier denselben Baustein wie im Rahmen (Ticket 11): Eine Option wählen setzt nur die lokale
 * Auswahl, gesperrt, solange ein anderes Fenster die Frage zeigt.
 */
import { computed, onMounted, useTemplateRef } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { InteractionBlockKind } from '../../../../shared/sessions/native-blocks/interaction'
import { useChatBridge } from '../../composables/use-chat-bridge'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { askMessage, bindInChat, type ChatTarget } from '../../interactions/chat-binding'
import { problemWordOf } from '../../interactions/frame-words'
import { hasDraft } from '../../interactions/compose-view'
import { useInteractionsStore } from '../../stores/interactions'
import InteractionMarkers from './InteractionMarkers.vue'
import NativeInteractionOptions from './NativeInteractionOptions.vue'
import InteractionStatus from './InteractionStatus.vue'
import QuickBlock from './QuickBlock.vue'

/** `anchored`: die Fassung, die der Agent an dieser Stelle zeigte; fehlt am Ende des Verlaufs. */
const props = defineProps<{ item: FrameItem; kind: InteractionBlockKind; anchored?: number }>()

const t = useMessages()
const words = computed(() => t.value.interactions)
const chat = computed(() => words.value.chat)
const store = useInteractionsStore()
const bridge = useChatBridge()
const actions = useSidebarActions()
const openButton = useTemplateRef('openButton')

const name = computed(() => words.value.questionName(props.item.title, props.item.question.text))
const target = computed<ChatTarget>(() => ({
  sessionId: bridge?.sessionId ?? '',
  interactionId: props.item.interactionId,
  version: props.item.version
}))
const current = () => store.items.find((one) => one.interactionId === props.item.interactionId)
/** Das Wort, warum eine Aktion an der gezeigten Fassung nicht geht; `undefined`, wenn sie geht. */
function refusalOf(action: 'answer' | 'ask', seen: ChatTarget = target.value): string | undefined {
  const bound = bindInChat(current(), seen, bridge?.state.value ?? 'disconnected', action)
  return 'reason' in bound ? chat.value.refusal[bound.reason] : undefined
}
const answerRefusal = computed(() => refusalOf('answer'))
const askRefusal = computed(() => refusalOf('ask'))
// Ein Problem des Versands steht an seiner Stelle; dann zeigt die Karte den Grund der Antwort nicht.
const shownRefusal = computed(() =>
  props.item.state === 'pending' && !problem.value ? answerRefusal.value : undefined
)
/** Der Grund der gesperrten Rückfrage als Wort, einmal je Karte; steht derselbe schon an der Antwort, nicht doppelt. */
const askWord = computed(() => (askRefusal.value === shownRefusal.value ? undefined : askRefusal.value))
const answerable = computed(() => props.item.state === 'pending' && answerRefusal.value === undefined)
const busy = computed(() => store.isSending(props.item.interactionId))
const ownDraft = computed(() => store.ownDrafts[props.item.interactionId])
const problem = computed(() => store.problems[props.item.interactionId])
const newer = computed(() => props.anchored !== undefined && props.item.version > props.anchored)
const inLarge = computed(() => store.chosen === props.item.interactionId && Boolean(store.returnTo))
/** Ein Bericht wie architecture (Ticket 50) zeigt seinen Baustein auch ohne Antwort, nur zum Betrachten. */
const block = computed(() =>
  answerable.value || props.item.state === 'published' ? props.item.block || undefined : undefined
)
const blockLocked = computed(() => busy.value || props.item.shownHere === false || !answerable.value)
const problemWord = computed(() => problem.value && problemWordOf(problem.value, words.value))
const canSend = computed(() => hasDraft(props.item) && answerable.value)
const canSendOwn = computed(() => Boolean(ownDraft.value) && answerable.value)
const mainLabel = computed(() => props.item.mainAction ?? words.value.send)

function own(): void {
  const seen = target.value
  bridge?.begin({
    kind: 'own',
    key: `own:${seen.interactionId}`,
    subject: name.value,
    text: ownDraft.value ?? '',
    refusal: () => refusalOf('answer', seen),
    apply: (text) => store.draftOwn(seen.interactionId, text.trim() ? text : undefined)
  })
}

/**
 * Eine Rückfrage zur Frage oder, mit `place`, zu einer Fundstelle (Ticket 18): ein eigenes Feld je Bezug, der
 * Nachrichtenentwurf bleibt daneben. Hinaus gehen nur Name, ID, Fassung, Frage und Fundstelle.
 */
function ask(place?: string): void {
  const seen = target.value
  bridge?.begin({
    kind: 'ask',
    key: place === undefined ? `ask:${seen.interactionId}` : `ask:${seen.interactionId}:${place}`,
    subject: place === undefined ? name.value : `${name.value} · ${place}`,
    refusal: () => refusalOf('ask', seen),
    released: (text) => askMessage(chat.value, current() ?? props.item, text, place)
  })
}

/** Die Großansicht: dieselbe Frage mit Auswahl und Entwurf; „Zur Session“ führt hierher zurück. */
function openLarge(): void {
  store.choose(props.item.interactionId)
  if (bridge) store.returnTo = { sessionId: bridge.sessionId, interactionId: props.item.interactionId }
  void actions.openPage('decisions')
}

// Zurück aus der Großansicht: Der Fokus kehrt zur auslösenden Stelle zurück.
onMounted(() => {
  if (store.returning !== props.item.interactionId) return
  store.returning = undefined
  openButton.value?.focus({ preventScroll: true })
})
</script>

<template>
  <section
    class="interaction-card"
    :aria-label="`${chat.kind[kind]} · ${name}`"
    :data-interaction="item.interactionId"
    :data-version="item.version"
  >
    <header>
      <span class="kind">{{ chat.kind[kind] }}</span>
      <strong class="name" dir="auto">{{ name }}</strong>
      <InteractionStatus :item="item" />
      <span v-if="newer" class="note">{{ chat.newer(item.version) }}</span>
      <span v-if="inLarge" class="note">{{ chat.inLarge }}</span>
      <button ref="openButton" type="button" class="button quiet small open" @click="openLarge">
        {{ chat.open }}
      </button>
    </header>
    <p v-if="item.question.text" class="question" dir="auto">{{ item.question.text }}</p>
    <QuickBlock v-if="block" :item="item" :block="block" :locked="blockLocked" />
    <NativeInteractionOptions
      v-else-if="item.question.options.length"
      :options="item.question.options"
      :draft="item.draft"
      :chosen-word="chat.chosen"
    />
    <p v-if="ownDraft" class="own" dir="auto">{{ chat.own }}: {{ ownDraft }}</p>
    <!-- Dieselben Markierungen wie in der Großansicht, auch die verwaisten (Ticket 18). -->
    <InteractionMarkers :item="item" :ask-refusal="askRefusal" @ask="ask" />
    <p v-if="problem" class="problem" role="alert">{{ problemWord }}</p>
    <p v-else-if="shownRefusal" class="refusal" role="status">{{ shownRefusal }}</p>
    <div class="actions">
      <button
        v-if="canSend"
        type="button"
        class="button primary small"
        :disabled="busy"
        @click="store.act(item, 'send')"
      >
        {{ mainLabel }}
      </button>
      <button
        v-if="canSendOwn"
        type="button"
        class="button small"
        :disabled="busy"
        @click="store.act(item, 'own', ownDraft)"
      >
        {{ words.sendOwn }}
      </button>
      <template v-if="answerable">
        <button type="button" class="button quiet small" :disabled="busy" @click="own">
          {{ chat.own }}
        </button>
        <button type="button" class="button quiet small" :disabled="busy" @click="store.act(item, 'decline')">
          {{ words.decline }}
        </button>
      </template>
      <button type="button" class="button quiet small" :disabled="askRefusal !== undefined" @click="ask()">
        {{ chat.ask }}
      </button>
      <span v-if="askWord" class="refusal" role="status">{{ chat.ask }} · {{ askWord }}</span>
    </div>
  </section>
</template>

<style scoped>
.interaction-card {
  display: grid;
  gap: 6px;
  min-width: 0;
  max-width: 72ch;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-m, 8px);
  overflow-wrap: anywhere;
}

header,
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.kind,
.note,
.refusal {
  color: var(--muted);
  font-size: var(--text-s);
}

.open {
  margin-inline-start: auto;
}

.question,
.own,
.problem,
.refusal {
  margin: 0;
}
</style>
