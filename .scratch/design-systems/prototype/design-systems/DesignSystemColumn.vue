<script setup lang="ts">
/**
 * Spalte neben der Seite (N6, D25). Am Designsystem die Reiter „Rückmeldungen (n)“ und „Prototypen (n)“;
 * „Prototypen“ sortiert nach Zustand (F14), je Zeile Session, Wort und „Übernehmen“ (F15), oben
 * „Auf alle übernehmen (n)“ mit Vorschau und danach dem Ergebnis (D18, F4, F16). Ohne Session bleibt „geändert“
 * stehen, dazu „Neue Session …“ (F5). Am Prototyp nur die Rückmeldungen (vereinfacht).
 */
import { computed } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import ApplyPreview from './ApplyPreview.vue'
import SegmentTabs from './SegmentTabs.vue'
import { useModel, type FakePrototype } from './model'

const props = withDefaults(defineProps<{ tabs?: boolean }>(), { tabs: true })
const { model, t } = useModel()
const app = useMessages()
const s = model.state
const system = computed(() => model.system(s.active))
const prototype = computed(() => model.prototype(s.active))
const linked = computed(() => (system.value ? model.linked(system.value.id) : []))
const outdated = computed(() => (system.value ? model.outdated(system.value.id) : []))
const sendable = computed(() => outdated.value.filter((p) => p.session).length)
const result = computed(() => (s.result && s.result.system === system.value?.id ? s.result : null))
const notes = computed(() =>
  system.value
    ? system.value.notes
    : Array.from({ length: prototype.value?.openNotes ?? 0 }, (_, i) => ['Abstand über der Tabelle', 'Knopf zu klein', 'Text kürzen'][i % 3] ?? '')
)
const tab = computed(() => (system.value ? s.column : 'notes'))
const tabList = computed(() => [
  { key: 'notes' as const, label: t.column.notes(notes.value.length) },
  { key: 'prototypes' as const, label: t.column.prototypes(linked.value.length) }
])

function word(p: FakePrototype): string {
  if (p.delivery === 'waiting') return app.value.studio.handoff.state.waiting
  if (p.delivery === 'sent') return app.value.studio.handoff.state.sent
  if (p.delivery === 'held') return app.value.studio.handoff.state.held
  return { current: t.rowState.current, changed: t.rowState.changed, 'tokens-waiting': t.rowState.tokensWaiting }[p.relation]
}
</script>

<template>
  <div class="ds-column">
    <SegmentTabs v-if="system && props.tabs" v-model="s.column" :tabs="tabList" :label="t.column.tabs" />
    <h3 v-else-if="props.tabs" class="column-heading">{{ app.studio.notes.heading(notes.length) }}</h3>

    <template v-if="tab === 'prototypes'">
      <ApplyPreview v-if="s.preview" />
      <div v-else class="apply-row">
        <button type="button" class="button" :disabled="!sendable" @click="s.preview = { ids: outdated.map((p) => p.id) }">
          {{ t.column.applyAll(sendable) }}
        </button>
        <p v-if="result" class="result" role="status">{{ t.column.result(result.sent, result.waiting, result.skipped) }}</p>
      </div>
      <p v-if="!linked.length" class="empty">{{ t.column.noneLinked }}</p>
      <ul class="list">
        <li v-for="p in linked" :key="p.id" class="item">
          <button type="button" class="open" @click="model.open(p.id)">
            <span class="name">{{ p.name }}</span>
            <span class="state" :class="{ strong: model.pending(p) || p.delivery === 'waiting' }">{{ word(p) }}</span>
          </button>
          <span class="session" :class="statusClass(p.session?.status)">
            <span v-if="p.session" class="status-dot" aria-hidden="true"></span>
            <span class="session-title">{{ p.session?.title ?? t.rowState.noSession }}</span>
            <span v-if="p.session" class="status-word">{{ sessionStatusWord(p.session.status) }}</span>
            <button v-if="model.pending(p) && p.session" type="button" class="button quiet row-action" @click="s.preview = { ids: [p.id] }">
              {{ t.bar.apply }}
            </button>
            <button v-else-if="model.pending(p)" type="button" class="button quiet row-action" @click="model.startSession(p)">
              {{ app.studio.menu.newSession }}
            </button>
          </span>
        </li>
      </ul>
    </template>
    <template v-else>
      <p v-if="!notes.length" class="empty">{{ app.studio.notes.empty }}</p>
      <ul class="list">
        <li v-for="(note, i) in notes" :key="i" class="item note">
          <span class="number">{{ i + 1 }}</span>
          <span class="note-text">{{ note }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.ds-column {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--sidebar);
}

.column-heading {
  margin: 0;
  padding: 10px 12px;
  font-size: var(--text-m);
  border-bottom: 1px solid var(--line);
}

.apply-row {
  display: grid;
  gap: 6px;
  padding: 8px;
}

.result {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  text-align: center;
}

.empty {
  margin: 0;
  padding: 16px;
  color: var(--muted);
  text-align: center;
}

.list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0 8px 12px;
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

.row-action {
  flex: none;
  min-height: 24px;
  margin-left: auto;
  padding-inline: 6px;
}

.item.note {
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
}

.number {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
