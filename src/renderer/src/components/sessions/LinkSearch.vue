<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useCombobox } from '../../composables/use-combobox'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { fieldText } from '../../search/folder-search-logic'
import type { SessionLink } from '../../sessions/dialog-preset'
import { linkLabel, linkRows } from '../../sessions/new-session-link'
import AppIcon from '../ui/AppIcon.vue'

/**
 * „Verknüpfen mit“ im Dialog „Neue Session“ (sessions/60): Suchfeld über die
 * Features dieses Ordners und ihre offenen Tickets, wie die Ordnersuche.
 */
const link = defineModel<SessionLink | undefined>({ required: true })

const t = useMessages()
const board = useWorkflowStateStore()
const field = useTemplateRef('field')

const { query, highlighted, listOpen, hits, close, pick, settle, fieldBinding } = useCombobox(
  (words) => linkRows(board.features, board.tickets, words),
  (row) => (link.value = row.link),
  field,
  useTemplateRef('options')
)

const label = computed(() => linkLabel(link.value, board.features, board.tickets, board.config?.epics))
const placeholder = computed(() =>
  query.value === undefined ? t.value.sessionDialogs.newSession.noLink : t.value.workflow.links.filter
)
/** Wie das Feld auf die offene Liste zeigt, und der Satz, wenn nichts passt. */
const listState = computed(() => {
  if (!listOpen.value) return {}
  if (!hits.value.length)
    return { controls: 'link-hits', noMatch: t.value.workflow.links.noMatch(query.value?.trim() ?? '') }
  return { controls: 'link-hits', activeDescendant: `link-hit-${highlighted.value}` }
})
const binding = fieldBinding(() => listState.value)
const canClear = computed(() => !!link.value && query.value === undefined)

const selected = (index: number): boolean => index === highlighted.value

function clear(): void {
  link.value = undefined
  close()
  field.value?.focus()
}

defineExpose({ settle })
</script>

<template>
  <div class="search">
    <input
      ref="field"
      v-bind="binding"
      :value="fieldText(query, label)"
      :aria-label="t.sessionDialogs.newSession.link"
      :placeholder="placeholder"
    />
    <button
      v-if="canClear"
      type="button"
      class="button quiet clear"
      :aria-label="t.sessionDialogs.newSession.clearLink"
      @click="clear"
    >
      <AppIcon name="close" />
    </button>
    <!-- Ohne „prevent“ nähme der Klick dem Feld den Fokus, und die Liste ginge zu. -->
    <div v-if="listOpen" class="combobox-results" @mousedown.prevent>
      <ul id="link-hits" role="listbox" :aria-label="t.sessionDialogs.newSession.linkHits">
        <template v-for="(row, index) in hits" :key="row.key">
          <li v-if="row.group" role="presentation" class="group">{{ row.group }}</li>
          <li
            ref="options"
            :id="`link-hit-${index}`"
            role="option"
            :aria-selected="selected(index)"
            :class="{ highlighted: selected(index), feature: row.kind === 'feature' }"
            @click="pick(row)"
          >
            <span class="number">{{ row.number }}</span>
            <span class="title">{{ row.title }}</span>
            <span class="status" :title="row.statusTitle">{{ row.statusLabel }}</span>
          </li>
        </template>
      </ul>
      <p v-if="listState.noMatch" class="hint" role="status">{{ listState.noMatch }}</p>
    </div>
  </div>
</template>

<style scoped>
.search {
  position: relative;
}

input {
  width: 100%;
  box-sizing: border-box;
}

/* Platz für den Knopf, der die Wahl entfernt. */
.search:has(.clear) input {
  padding-right: 32px;
}

.clear {
  position: absolute;
  top: 50%;
  right: 4px;
  padding: 3px;
  transform: translateY(-50%);
}

/* Mehr Platz als in der Ordnersuche: Features und Tickets mit Status. */
.combobox-results {
  max-height: min(260px, 40vh);
}

li[role='option'] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

li[role='option']:hover {
  background: var(--hover);
}

li.highlighted {
  color: var(--accent);
  background: var(--selected);
}

.group {
  padding: 6px 8px 2px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.title {
  min-width: 0;
  overflow-wrap: anywhere;
}

.number {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* Das Feature ist die Überschrift seiner Gruppe und wählbar wie ein Ticket. */
li.feature {
  grid-template-columns: minmax(0, 1fr);
  margin-top: 2px;
  font-weight: 600;
}

li.feature .number,
li.feature .status {
  display: none;
}

.status {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.hint {
  margin: 0;
  padding: 3px 8px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
