<script setup lang="ts">
/**
 * Ein Eintrag der Liste „Entscheidungen“ (agent-driven-interactions/07): die Frage mit Zweck, Status, Werkzeug und
 * ausstehender Zustellung, darunter ihre Session; deren Name führt zu ihr, wenn die Session bekannt ist.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionsStore } from '../../stores/interactions'
import InteractionStatus from './InteractionStatus.vue'
import PinnedToolWord from './PinnedToolWord.vue'

const props = defineProps<{ item: FrameItem; current: boolean; session: Session | undefined; name: string }>()
const emit = defineEmits<{ open: [session: Session] }>()

const t = useMessages()
const store = useInteractionsStore()
/** Der Name einer Frage in der Liste: Titel, sonst Fragetext, sonst „Frage“. */
const title = computed(() => t.value.interactions.questionName(props.item.title, props.item.question.text))
const ariaCurrent = computed(() => (props.current ? 'true' : undefined))
</script>

<template>
  <button
    type="button"
    class="button quiet question"
    :aria-current="ariaCurrent"
    :data-interaction="item.interactionId"
    @click="store.choose(item.interactionId)"
  >
    <span class="question-title">{{ title }}</span>
    <span class="question-facts">
      <span v-if="item.purpose" class="question-purpose">{{ t.interactions.purpose[item.purpose] }} · </span>
      <InteractionStatus :item="item" class="question-state" />
      <PinnedToolWord :item="item" />
      <span v-if="item.pendingDelivery" class="question-delivery" data-test="delivery-pending">
        · {{ t.interactions.deliveryPending }}</span
      >
    </span>
  </button>
  <button
    v-if="session"
    type="button"
    class="button quiet small session-link"
    :aria-label="t.interactions.toSession(name)"
    data-test="decision-session-link"
    @click="emit('open', session)"
  >
    {{ name }}
  </button>
  <span v-else class="session-name">{{ name }}</span>
</template>

<style scoped>
.question {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  text-align: start;
}

.question[aria-current='true'] {
  background: var(--selected);
}

.question-title {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.question-facts {
  font-size: var(--text-s);
  color: var(--muted);
}

.question-state {
  color: var(--status-color, var(--muted));
}

/* Die Session gehört zu ihrer Frage: dicht darunter, ihr Text bündig mit dem Titel. */
.session-link,
.session-name {
  align-self: flex-start;
  margin-top: -4px;
  font-size: var(--text-s);
  color: var(--muted);
}

.session-link {
  min-height: 22px;
  margin-inline-start: 4px;
}

.session-name {
  margin-inline-start: 12px;
}
</style>
