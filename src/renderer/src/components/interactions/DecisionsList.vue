<script setup lang="ts">
/**
 * Die Liste der Seite „Entscheidungen“ (agent-driven-interactions/07, bedienung.md „Übersicht und Rahmen“):
 * Suche über Titel, Fragetext und Session, Filter nach Status, Zeitraum und Session, die Abschnitte offen,
 * Lernen und prüfen, Informationen und abgeschlossen. Jeder Eintrag nennt seine Session; ihr Name führt zu ihr,
 * so unterscheiden sich gleichnamige Fragen zweier Sessions. Ganz unten, nach allen Einträgen, „Komponenten“.
 * Angeheftete Favoriten und Werkzeuge (Ticket 23, Q59) stehen ganz oben, unabhängig von Status und Zeitraum; die
 * Liste zeigt sie aus dem gespeicherten Stand, ohne einen Gast zu öffnen.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import {
  decisionSections,
  filtered,
  NO_FILTERS,
  PERIOD_FILTERS,
  sessionChoices,
  STATUS_FILTERS
} from '../../interactions/decision-list'
import { titleOf } from '../../sessions/status'
import { useInteractionsStore } from '../../stores/interactions'
import { useInteractionPinsStore } from '../../stores/interaction-pins'
import { useSessionsStore } from '../../stores/sessions'
import AppIcon from '../ui/AppIcon.vue'
import DecisionsEntry from './DecisionsEntry.vue'

/** `current`: die gezeigte Frage; fehlt, wenn die Komponenten offen sind. */
defineProps<{ current?: string | undefined }>()

const t = useMessages()
const store = useInteractionsStore()
const sessions = useSessionsStore()
const actions = useSidebarActions()

const sessionOf = (item: FrameItem) => sessions.sessions?.find((row) => row.id === item.sessionId)
/** Der Name der Session einer Frage; ohne bekannte Session „Unbekannte Session“. */
const nameOf = (item: FrameItem): string => {
  const session = sessionOf(item)
  return session ? titleOf(session) : t.value.interactions.unknownSession
}
const pins = useInteractionPinsStore()
const sections = computed(() =>
  decisionSections(store.items, store.filters, { now: Date.now(), nameOf, pinned: pins.pinned })
)
const choices = computed(() => sessionChoices(store.items, nameOf))

/** Der Sessionfilter als Wert des Feldes: leer für alle. */
const sessionFilter = computed({
  get: () => store.filters.session ?? '',
  set: (value: string) => {
    const { session: _old, ...rest } = store.filters
    const chosen = choices.value.find((choice) => choice.sessionId === value)?.sessionId
    store.filters = chosen === undefined ? rest : { ...rest, session: chosen }
  }
})
</script>

<template>
  <div class="decision-list">
    <div class="filters">
      <input
        v-model="store.filters.search"
        type="search"
        maxlength="200"
        :placeholder="t.interactions.search"
        :aria-label="t.interactions.searchLabel"
        data-test="decision-search"
      />
      <select v-model="store.filters.status" :aria-label="t.interactions.statusLabel" data-test="decision-status">
        <option v-for="status in STATUS_FILTERS" :key="status" :value="status">
          {{ t.interactions.statusFilter[status] }}
        </option>
      </select>
      <select v-model="store.filters.period" :aria-label="t.interactions.periodLabel" data-test="decision-period">
        <option v-for="period in PERIOD_FILTERS" :key="period" :value="period">
          {{ t.interactions.periodFilter[period] }}
        </option>
      </select>
      <select v-model="sessionFilter" :aria-label="t.interactions.sessionLabel" data-test="decision-session">
        <option value="">{{ t.interactions.allSessions }}</option>
        <option v-for="choice in choices" :key="choice.sessionId" :value="choice.sessionId">{{ choice.name }}</option>
      </select>
    </div>

    <nav class="entries" :aria-label="t.interactions.list">
      <section v-for="section in sections" :key="section.id" :data-section="section.id">
        <h2 class="section-title">{{ t.interactions.section[section.id] }}</h2>
        <ul>
          <li v-for="item in section.items" :key="item.interactionId" class="entry">
            <DecisionsEntry
              :item="item"
              :current="item.interactionId === current"
              :session="sessionOf(item)"
              :name="nameOf(item)"
              @open="actions.open"
            />
          </li>
        </ul>
      </section>
      <div v-if="store.items.length && !sections.length" class="no-matches">
        <p class="notice">{{ t.interactions.noMatches }}</p>
        <button
          v-if="filtered(store.filters)"
          type="button"
          class="button"
          data-test="clear-filters"
          @click="store.filters = { ...NO_FILTERS }"
        >
          {{ t.interactions.clearFilters }}
        </button>
      </div>
      <p v-else-if="!store.items.length" class="notice">{{ t.interactions.empty }}</p>
    </nav>

    <button
      type="button"
      class="button quiet components"
      :aria-pressed="store.components"
      data-test="components"
      @click="store.components = true"
    >
      <AppIcon name="cards" /> {{ t.interactions.components }}
    </button>
  </div>
</template>

<style scoped>
.decision-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
}

.filters {
  display: grid;
  gap: 6px;
}

.entries {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 12px;
  /* Bei wenig Höhe bleiben Überschrift und ein Eintrag sichtbar; dann rollt die Seite. */
  min-height: 7.5rem;
  overflow: hidden auto;
}

.section-title {
  margin: 0 0 4px;
  font-size: var(--text-s);
  color: var(--muted);
}

/* Zwischen den Einträgen mehr Luft als zwischen Frage und ihrer Session (`DecisionsEntry.vue`). */
ul {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.no-matches {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

/* „Komponenten“ steht ganz unten, nach allen Einträgen. */
.components {
  align-self: flex-start;
  margin-top: auto;
}
</style>
