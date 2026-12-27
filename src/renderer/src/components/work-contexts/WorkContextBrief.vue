<script setup lang="ts">
/**
 * Die Kurzansicht eines Arbeitsstands im rechten Bereich (M15, Ticket 54; D35, D42, Clickdummy
 * `mini`): Aufgaben mit Kurzfortschritt aus dem bestätigten Inhalt, nie aus einem Entwurf. Ohne
 * Aufgaben steht „Noch keine Aufgaben“ ohne Balken. Im bearbeitbaren Stand legt der Nutzer hier
 * Aufgaben mit optionaler Priorität an und erledigt sie; das ändert den bestätigten Inhalt sofort
 * und verschiebt kein Board-Ticket. Ein abgeschlossener oder archivierter Stand ist nur lesbar
 * (Ticket 57, D42) und sagt das als Wort; eine Ablehnung des Bestands steht als Grund da.
 * Prüfergebnisse, die nur ein Agent angibt, stehen als solche da, nie als Messung (Ticket 61).
 * Darunter offene Vorschläge, Reviews und die letzten Änderungen (`WorkContextBriefRecent.vue`).
 */
import { computed, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextTasks } from '../../composables/use-work-context-tasks'
import { useWorkContextSuggestionsStore } from '../../stores/work-context-suggestions'
import { claimedTests } from '../../../../shared/work-contexts/suggestions'
import { shortProgress } from '../../../../shared/work-contexts/tasks'
import SessionSourcesButton from './SessionSourcesButton.vue'
import WorkContextTasks from './WorkContextTasks.vue'
import WorkContextBriefFacts from './WorkContextBriefFacts.vue'
import WorkContextBriefProgress from './WorkContextBriefProgress.vue'
import WorkContextBriefRecent from './WorkContextBriefRecent.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const { context, entries, state } = useWorkContextTasks(() => props.id)
const progress = computed(() => shortProgress(entries.value))
const suggestions = useWorkContextSuggestionsStore()
watch(
  () => props.id,
  (id) => void suggestions.load(id),
  { immediate: true }
)
const origins = computed(() => suggestions.contributions[props.id]?.origins ?? [])
const claims = computed(() => claimedTests(entries.value, origins.value))
const locked = computed(() => (state.value === 'completed' || state.value === 'archived' ? state.value : undefined))
</script>

<template>
  <section v-if="context" class="work-context-brief" :aria-label="context.title">
    <h2>{{ context.title }}</h2>
    <small v-if="locked" class="locked" role="status">{{ t.workContextLifecycle.notices[locked] }}</small>
    <WorkContextBriefProgress :done="progress.done" :open="progress.open" />
    <WorkContextTasks :id="id" :empty="false" />
    <WorkContextBriefFacts :blockers="progress.blockers" :tests="progress.tests" :claims="claims" />
    <WorkContextBriefRecent :id="id" :revision="context.revision" />
    <SessionSourcesButton />
  </section>
</template>

<style scoped>
.work-context-brief {
  display: grid;
  gap: 8px;
  align-content: start;
  padding: 12px;
  overflow: auto;
}

.work-context-brief h2 {
  margin: 0;
  font-size: var(--text-l);
}

.locked {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
