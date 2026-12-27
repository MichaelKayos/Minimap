<script setup lang="ts">
/**
 * Die Übersicht der Arbeitsstände im Hauptbereich (M15, Ticket 53; Spec „Arbeitsstände in der
 * Oberfläche“): Ribbon, „Gehe zu“ und Suche öffnen sie. Je Stand Name, Zustand als Wort,
 * Verknüpfungen und letzte Änderung; ein Klick öffnet den Editor. Ohne Stand steht ein Wort. Unten
 * stehen der Platzbedarf des Bestands und, nach einer Rücksicherung, was Minimap erneut gelöscht und
 * widerrufen hat (S-60, S-61; ADR 0028).
 */
import { computed, onMounted, ref } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkContextRows } from '../../composables/use-work-context-rows'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { useReviewReturnStore } from '../../stores/work-context-review-return'
import { useWorkContextDeletionStore } from '../../stores/work-context-deletion'
import { restoredText, storeSize } from '../../work-contexts/store-info'
import WorkContextCreate from './WorkContextCreate.vue'

const t = useMessages()
const contexts = useWorkContextsStore()
const actions = useSidebarActions()
const { rows } = useWorkContextRows()
const creating = ref(false)
/** Zurück von einer Prüfung, deren Arbeitsstand verschwunden ist (Ticket 76). */
const returning = useReviewReturnStore()

const deletion = useWorkContextDeletionStore()
const size = computed(() => deletion.info && storeSize(deletion.info.bytes, currentLocale()))
const restored = computed(
  () => deletion.info && restoredText(deletion.info.restored, t.value.workContextDeletion.restored)
)

onMounted(() => {
  if (!contexts.loaded) void contexts.load()
  void deletion.loadInfo()
})
</script>

<template>
  <section class="page work-context-overview">
    <header>
      <div class="title-row">
        <h1 class="page-title">{{ t.workContexts.title }}</h1>
        <div class="actions">
          <button type="button" class="button primary" :disabled="creating" @click="creating = true">
            {{ t.workContexts.newContext }}
          </button>
        </div>
      </div>
    </header>
    <div class="body">
      <p v-if="returning.lost" class="notice" role="status">{{ t.workContextReviews.lost }}</p>
      <WorkContextCreate v-if="creating" class="create" @created="actions.openWorkContext" @cancel="creating = false" />
      <p v-if="!rows.length" class="notice" role="status">{{ t.workContexts.empty }}</p>
      <ul v-else class="entries" :aria-label="t.workContexts.list">
        <li v-for="row in rows" :key="row.id">
          <button type="button" class="entry" @click="actions.openWorkContext(row.id)">
            <strong>{{ row.title }}</strong>
            <small>{{ row.stateWord }} · {{ row.detail }}</small>
          </button>
        </li>
      </ul>
      <p v-if="restored" class="notice restored" role="status">{{ restored }}</p>
      <dl v-if="size" class="store">
        <dt>{{ t.workContextDeletion.storage }}</dt>
        <dd>{{ size }}</dd>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.work-context-overview {
  height: 100%;
}

.store {
  display: flex;
  gap: 6px;
  margin: 12px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.store dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.create {
  max-width: 420px;
  padding-inline: 0;
}

.entries {
  display: grid;
  gap: 4px;
  max-width: 720px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 8px 10px;
  color: var(--text);
  text-align: start;
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: inherit;
  cursor: pointer;
}

.entry:hover {
  background: var(--hover);
}

.entry small {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
