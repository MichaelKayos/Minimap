<script setup lang="ts">
/**
 * Der Reiter „Prototypen (n)“ am Designsystem (design-systems/07, D25, wie im
 * Clickdummy): die verknüpften Prototypen nach Zustand sortiert, je Zeile
 * Name und Zustandswort, darunter die Session mit Statuswort. Ein Klick
 * öffnet den Prototyp. Steht in der Spalte neben der Musterseite oder als
 * Reiter der rechten Leiste. Oben „Auf alle übernehmen (n)“ mit Vorschau und
 * danach der Ergebniszeile, je Zeile „Übernehmen“ oder ohne Session „Neue
 * Session …“ (design-systems/09, D18, D27).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { statusClass } from '../../sessions/status'
import { useStudioStore } from '../../stores/studio'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import { offersApply } from '../../studio/design-system-apply'
import StudioDesignSystemApplyAll from './StudioDesignSystemApplyAll.vue'

/** In der Spalte neben der Musterseite wie im Reiter der rechten Leiste füllt die Liste die Höhe. */
defineProps<{ inSidebar?: boolean }>()
const store = useStudioDesignSystemTabStore()
const apply = useStudioDesignSystemApplyStore()
const studio = useStudioStore()
const t = useMessages()
const words = computed(() => t.value.studio.designSystems)

/**
 * Je Zeile das Wort (der Stand des Auftrags, sonst wie der Prototyp zum
 * Designsystem steht), ob es hervorgehoben ist, und die Aktion: „Übernehmen“
 * mit Session, sonst „Neue Session …“, solange „geändert“ offen ist.
 */
const items = computed(() =>
  apply.rows.map((row) => {
    const offers = offersApply(row.state, row.delivery)
    const word = row.delivery ? t.value.studio.handoff.state[row.delivery.state] : words.value.linkedState[row.state]
    const action = offers ? (row.hasSession ? ('apply' as const) : ('new-session' as const)) : undefined
    const actionLabel = action === 'apply' ? words.value.apply.apply : t.value.studio.menu.newSession
    return { ...row, word, strong: offers || row.delivery?.state === 'waiting', action, actionLabel }
  })
)

function act(id: string, action: 'apply' | 'new-session'): void {
  if (action === 'apply') openOne(id)
  else apply.newSession(id)
}

function openOne(id: string): void {
  if (store.system) apply.openPreview(store.system.id, [id])
}
</script>

<template>
  <section
    class="ds-prototypes"
    :class="{ 'in-sidebar': inSidebar }"
    :aria-label="words.column.prototypes(store.rows.length)"
    data-design-system-prototypes
  >
    <StudioDesignSystemApplyAll v-if="store.rows.length" />
    <p v-if="!store.rows.length" class="empty">{{ words.column.noneLinked }}</p>
    <ul v-else class="list">
      <li v-for="row in items" :key="row.id" class="item" data-linked-prototype :data-id="row.id">
        <button type="button" class="open" @click="studio.open(row.id)">
          <span class="name" :title="row.name">{{ row.name }}</span>
          <span class="state" :class="{ strong: row.strong }" data-state>{{ row.word }}</span>
        </button>
        <span class="session" :class="statusClass(row.status)">
          <span v-if="row.hasSession" class="status-dot" aria-hidden="true"></span>
          <span class="session-title" :title="row.session">{{ row.session }}</span>
          <span v-if="row.statusWord" class="status-word">{{ row.statusWord }}</span>
          <button
            v-if="row.action"
            type="button"
            class="button quiet row-action"
            :data-row-action="row.action"
            @click="act(row.id, row.action)"
          >
            {{ row.actionLabel }}
          </button>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.ds-prototypes {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.ds-prototypes.in-sidebar {
  flex: 1;
}

.row-action {
  flex: none;
  margin-left: auto;
}

.empty {
  margin: 0;
  padding: 16px;
  color: var(--muted);
  text-align: center;
}

.list {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 2px;
  min-height: 0;
  margin: 0;
  padding: 8px;
  overflow: auto;
  list-style: none;
}

.item {
  display: grid;
  gap: 1px;
  padding: 6px 8px;
  border-radius: var(--radius-s);
}

.item:hover {
  background: var(--hover);
}

.open {
  display: flex;
  gap: 8px;
  align-items: baseline;
  min-width: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.open:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.state {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.state.strong {
  color: var(--text);
  font-weight: 600;
}

.session {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  min-height: 24px;
  color: var(--muted);
  font-size: var(--text-s);
}

.session-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-word {
  flex: none;
}
</style>
