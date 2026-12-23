<script setup lang="ts">
/**
 * Live-Übertragung einzelner Felder (agent-driven-interactions/18, sicherheit.md „Live-Modus“: sichtbare Feldliste,
 * Ziel und Stoppen-Aktion). Aus ist der Standard. Der Nutzer wählt Felder und sieht den Empfänger; erst „Freigeben“
 * lässt den Agenten deren Werte lesen. „Beenden“ widerruft sofort, eine neue Fassung ebenso.
 */
import { computed, ref, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { liveFieldLabels } from '../../interactions/feedback-view'
import { problemWordOf } from '../../interactions/frame-words'
import { titleOf } from '../../sessions/status'
import { useInteractionFeedbackStore } from '../../stores/interaction-feedback'
import { useSessionsStore } from '../../stores/sessions'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const feedback = useInteractionFeedbackStore()
const sessions = useSessionsStore()
const fields = computed(() => liveFieldLabels(props.item, words.value.liveFields))
const released = computed(() => props.item.live ?? [])
const open = ref(false)
const chosen = ref<string[]>([...released.value])
const busy = computed(() => feedback.sending === props.item.interactionId)
const problem = computed(() => feedback.problems[props.item.interactionId])
const recipient = computed(() => {
  const session = sessions.sessions?.find((one) => one.id === props.item.sessionId)
  return words.value.liveRecipient(session ? titleOf(session) : t.value.interactions.unknownSession)
})
const labels = computed(() =>
  released.value.map((id) => fields.value.find((field) => field.id === id)?.label ?? id).join(', ')
)

// Was freigegeben ist, steht gewählt; ändert es sich (Freigabe, Widerruf, neue Fassung), folgt die Wahl. Ein neuer
// Stand der Frage mit denselben Feldern lässt angekreuzte Felder stehen.
watch(
  () => released.value.join('\n'),
  () => (chosen.value = [...released.value])
)

async function apply(next: string[]): Promise<void> {
  if (await feedback.release(props.item, next)) open.value = false
}
</script>

<template>
  <div v-if="fields.length || released.length" class="live">
    <div class="live-row">
      <button
        type="button"
        class="button quiet small"
        :aria-expanded="open"
        data-test="live-toggle"
        @click="open = !open"
      >
        {{ words.live }}
      </button>
      <span v-if="released.length" class="live-on" role="status" data-test="live-status"
        >{{ words.liveOn(released.length) }} · {{ labels }}</span
      >
      <button
        v-if="released.length"
        type="button"
        class="button small"
        :disabled="busy"
        data-test="live-stop"
        @click="apply([])"
      >
        {{ words.liveStop }}
      </button>
    </div>
    <fieldset v-if="open" class="live-panel" data-test="live-panel">
      <legend>{{ words.liveHeading }}</legend>
      <p class="recipient">{{ recipient }}</p>
      <label v-for="field in fields" :key="field.id" class="field">
        <input v-model="chosen" type="checkbox" :value="field.id" />
        <span dir="auto">{{ field.label }}</span>
      </label>
      <p v-if="problem" class="problem" role="alert">{{ problemWordOf(problem, t.interactions) }}</p>
      <div class="actions">
        <button type="button" class="button quiet small" @click="open = false">{{ words.cancel }}</button>
        <button
          type="button"
          class="button primary small"
          :disabled="busy || chosen.length === 0"
          data-test="live-release"
          @click="apply(chosen)"
        >
          {{ words.liveRelease }}
        </button>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.live {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.live-row,
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.live-on {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.live-panel {
  display: grid;
  gap: 4px;
  margin: 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.recipient,
.problem {
  margin: 0;
}

.recipient {
  color: var(--muted);
}

.problem {
  color: var(--red);
}

.field {
  display: flex;
  align-items: center;
  gap: 6px;
}

.actions {
  justify-content: flex-end;
}
</style>
