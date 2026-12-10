<script setup lang="ts">
/** Name des Features mit „Feature bearbeiten“ und darunter der Ordner der Tickets, ein Klick zeigt ihn im Explorer. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useExplorerStore } from '../../stores/explorer'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../frame/AppIcon.vue'

const workflow = useWorkflowStore()
const explorer = useExplorerStore()
const t = useMessages()

const title = computed(() => workflow.feature?.title ?? workflow.featureId)
const issuesFolder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues` : ''))

function showIssues(): void {
  if (issuesFolder.value) explorer.reveal(issuesFolder.value)
}
</script>

<template>
  <div class="heading">
    <div class="name">
      <h1 id="board-title" tabindex="-1" class="page-title">{{ title }}</h1>
      <button
        v-if="workflow.feature"
        type="button"
        class="icon-button edit"
        :aria-label="t.workflow.board.editFeatureLabel"
        :title="t.workflow.board.editFeatureLabel"
        @click="workflow.editFeatureOpen = true"
      >
        <AppIcon name="rename" />
      </button>
    </div>
    <button
      v-if="workflow.feature"
      type="button"
      class="path"
      :title="t.workflow.board.showInExplorer"
      @click="showIssues"
    >
      {{ issuesFolder }}/
    </button>
  </div>
</template>

<style scoped>
/*
 * Der Name gibt Platz ab, bevor die Knöpfe umbrechen: Öffnen sich die Details,
 * bleibt der Kopf eine Zeile hoch und die Spalten springen nicht nach unten.
 */
.heading {
  flex: 1 1 0;
  min-width: 120px;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.name .edit {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
}

.name .edit .ui-icon {
  width: 16px;
  height: 16px;
}

/* Der Ordner der Tickets: ruhig, ein Klick zeigt ihn im Explorer. */
.path {
  display: inline-block;
  max-width: 100%;
  margin: 2px 0 0;
  padding: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
  overflow-wrap: anywhere;
}

.path:hover {
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--line-hover);
  text-underline-offset: 3px;
}
</style>
