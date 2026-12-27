<script setup lang="ts">
/**
 * Die offenen Fragen aus den Ereignissen eines Arbeitsstands (M15, Ticket 62; Clickdummy Weg 10),
 * über allen Reitern des Editors: der Abschlussvorschlag (`WorkContextClosing`) und das Vorgemerkte
 * aus Pause oder Abschluss mit „Ohne Übernahme“ und „Übernehmen und fortsetzen“. Ohne Frage nichts.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextFacts } from '../../composables/use-work-context-facts'
import { closingCause, heldCount } from '../../../../shared/work-contexts/events'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import WorkContextClosing from './WorkContextClosing.vue'

const props = defineProps<{ context: WorkContext }>()

const t = useMessages()
const words = computed(() => t.value.workContextEvents)
const { store, known } = useWorkContextFacts(() => props.context.id)

const state = computed(() => props.context.state ?? 'active')
const cause = computed(() => (known.value ? closingCause(state.value, known.value) : undefined))
const held = computed(() => (state.value === 'archived' ? 0 : heldCount(known.value?.facts ?? [])))
</script>

<template>
  <div v-if="cause || held" class="prompts">
    <WorkContextClosing v-if="cause" :context="context" :cause="cause" />
    <div v-if="held" class="control-row held" role="group" :aria-label="words.resume.title">
      <span role="status">{{ words.held(held) }}</span>
      <button type="button" class="button small" :disabled="store.busy" @click="store.settleHeld(context.id, 'skip')">
        {{ state === 'paused' ? words.resume.skip : words.resume.skipOnly }}
      </button>
      <button
        type="button"
        class="button small primary"
        :disabled="store.busy"
        @click="store.settleHeld(context.id, 'take')"
      >
        {{ state === 'active' ? words.resume.takeOnly : words.resume.take }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.prompts {
  display: grid;
  gap: 10px;
}
</style>
