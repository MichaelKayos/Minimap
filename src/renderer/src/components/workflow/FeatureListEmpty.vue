<script setup lang="ts">
/**
 * Anstelle der Feature-Liste, wenn sie leer ist: kein Treffer für die Suche,
 * alle Features eingestellt, oder noch gar keins (mit dem Weg hinein).
 */
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'

/**
 * `kind`: `epics` (Übersicht mit Epics: Suche ohne Treffer) und `epic` (Seite
 * eines Epics, ohne Weg „Neues Feature“); sonst die Übersicht ohne Epics.
 */
defineProps<{ query: string; visibleCount: number; sunsetCount: number; missingInEmpty: boolean; root: string; kind?: 'epics' | 'epic' | undefined }>()

const workflow = useWorkflowStore()
const t = useMessages()
</script>

<template>
  <p v-if="kind === 'epics'" class="empty">{{ t.workflow.features.epics.noMatchAny(query) }}</p>
  <p v-else-if="kind === 'epic' && visibleCount" class="empty">{{ t.workflow.features.epics.noMatchInEpic(query) }}</p>
  <p v-else-if="kind === 'epic'" class="empty">{{ sunsetCount ? t.workflow.features.epics.pageAllSunset : t.workflow.features.epics.pageEmpty }}</p>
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
    <button type="button" class="button primary empty-action" @click="workflow.newFeatureOpen = true">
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
</style>
