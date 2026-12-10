<script setup lang="ts">
/**
 * Anstelle der Feature-Liste, wenn sie leer ist: kein Treffer für die Suche,
 * alle Features eingestellt, oder noch gar keins (mit dem Weg hinein).
 */
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import AppIcon from '../ui/AppIcon.vue'

/**
 * `kind`: `epics` (Übersicht mit Epics: Suche ohne Treffer) und `epic` (Seite
 * eines Epics mit `epicId`; ohne Features hier die Wege „Neues Feature“ und
 * „Bestehende Features zuordnen …“); sonst die Übersicht ohne Epics.
 */
defineProps<{
  query: string
  visibleCount: number
  sunsetCount: number
  missingInEmpty: boolean
  root: string
  kind?: 'epics' | 'epic' | undefined
  epicId?: string | undefined
}>()

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const t = useMessages()

function assignInto(id: string): void {
  if (board.config) workflowDialogs.epicDialog = { kind: 'assign', id }
}
</script>

<template>
  <p v-if="kind === 'epics'" class="empty">{{ t.workflow.features.epics.noMatchAny(query) }}</p>
  <p v-else-if="kind === 'epic' && visibleCount" class="empty">{{ t.workflow.features.epics.noMatchInEpic(query) }}</p>
  <p v-else-if="kind === 'epic' && sunsetCount" class="empty">{{ t.workflow.features.epics.pageAllSunset }}</p>
  <div v-else-if="kind === 'epic'" class="empty">
    <p>{{ t.workflow.features.epics.pageEmpty }}</p>
    <div v-if="epicId" class="empty-actions">
      <button type="button" class="button primary" @click="workflowDialogs.openNewFeature(epicId)">
        <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
      </button>
      <button type="button" class="button quiet" :aria-disabled="!board.config" @click="assignInto(epicId)">
        {{ t.workflow.features.epics.assignExisting }}
      </button>
    </div>
  </div>
  <p v-else-if="visibleCount" class="empty">{{ t.workflow.features.noMatch(query) }}</p>
  <p v-else-if="sunsetCount" class="empty">{{ t.workflow.features.allSunset }}</p>
  <div v-else class="empty">
    <AppIcon name="folder" class="empty-glyph" />
    <p>{{ t.workflow.features.empty }}</p>
    <p class="hint">
      <template v-if="missingInEmpty">
        {{ t.workflow.features.rootProblem(root, 'missing') }} {{ t.workflow.features.missingRootHint }}
      </template>
      <template v-else>{{ t.workflow.features.emptyHint(root) }}</template>
    </p>
    <!-- Der eine helle Knopf der Ansicht: Ohne Features ist das der Weg hinein. -->
    <button type="button" class="button primary empty-action" @click="workflowDialogs.newFeatureOpen = true">
      <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
    </button>
  </div>
</template>

<style scoped>
/* Leere Zustände: eine gestrichelte Fläche anstelle der Liste. */
.empty {
  margin: 0;
  padding: 24px 16px;
  color: var(--muted);
  text-align: center;
  overflow-wrap: anywhere;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
}

div.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

div.empty p {
  margin: 0;
  color: var(--text);
}

div.empty .hint {
  max-width: 48ch;
  color: var(--muted);
  font-size: var(--text-m);
}

.empty-glyph {
  width: 24px;
  height: 24px;
  color: var(--hidden);
}

.empty-action {
  margin-top: 8px;
}

.empty-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-top: 8px;
}
</style>
