<script setup lang="ts">
/**
 * Die erfassten Ereignisse eines Arbeitsstands im Reiter Versionen (M15, Ticket 62; Clickdummy
 * Weg 10): die jüngsten Fakten mit ihrer Wirkung als Wort und „Arbeitsstand aktualisieren“, das
 * keinen Modellaufruf startet. Die offenen Fragen daraus stehen über den Reitern
 * (`WorkContextEventPrompts.vue`).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextFacts } from '../../composables/use-work-context-facts'
import type { WorkContext } from '../../../../shared/work-contexts/model'

const props = defineProps<{ context: WorkContext }>()

/** Wie viele der jüngsten Fakten die Liste zeigt. */
const SHOWN = 8

const t = useMessages()
const words = computed(() => t.value.workContextEvents)
const { store, known } = useWorkContextFacts(() => props.context.id)
const recent = computed(() => (known.value?.facts ?? []).slice(-SHOWN).reverse())
</script>

<template>
  <section class="events" :aria-labelledby="`${context.id}-events`">
    <div class="control-row head">
      <h2 :id="`${context.id}-events`">{{ words.title }}</h2>
      <button type="button" class="button small" :disabled="store.busy" @click="store.refresh(context.id)">
        {{ store.busy ? words.refreshing : words.refresh }}
      </button>
    </div>
    <p v-if="!recent.length" class="notice">{{ words.none }}</p>
    <ul v-else class="compact-list facts">
      <li v-for="fact in recent" :key="fact.key">
        <span class="text">{{ fact.text }}</span>
        <span class="state">{{ words.states[fact.state] }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.events {
  display: grid;
  gap: 10px;
}

.head h2 {
  margin: 0;
  font-size: var(--text-l);
}

.facts {
  gap: 4px;
}

.facts li {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  min-width: 0;
}

.facts .text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.facts .state {
  flex: none;
  color: var(--muted);
}
</style>
