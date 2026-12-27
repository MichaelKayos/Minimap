<script setup lang="ts">
/**
 * Name des Features mit „Feature bearbeiten“ und darunter der Ordner der Tickets, ein Klick zeigt ihn im Explorer;
 * daneben die Hinweise der Erweiterungen am Feature (`featureHints`, agent-driven-interactions/19).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useExplorerStore } from '../../stores/explorer'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import AppIcon from '../ui/AppIcon.vue'

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const explorer = useExplorerStore()
const t = useMessages()
const slots = usePluginSlotsStore()

const title = computed(() => board.feature?.title ?? board.featureId)
const issuesFolder = computed(() => (board.feature ? `${board.feature.path}/issues` : ''))

function showIssues(): void {
  if (issuesFolder.value) explorer.reveal(issuesFolder.value)
}
</script>

<template>
  <div class="heading">
    <div class="name">
      <h1 id="board-title" tabindex="-1" class="page-title">{{ title }}</h1>
      <button
        v-if="board.feature"
        type="button"
        class="icon-button square edit"
        :aria-label="t.workflow.board.editFeatureLabel"
        :title="t.workflow.board.editFeatureLabel"
        @click="workflowDialogs.show({ kind: 'edit-feature' })"
      >
        <AppIcon name="rename" />
      </button>
    </div>
    <button
      v-if="board.feature"
      type="button"
      class="path"
      :title="t.workflow.board.showInExplorer"
      @click="showIssues"
    >
      {{ issuesFolder }}/
    </button>
    <div v-if="board.feature && slots.featureHints.length" class="feature-hints">
      <component
        :is="hint"
        v-for="(hint, index) in slots.featureHints"
        :key="`plugin-hint-${index}`"
        :feature="board.feature"
      />
    </div>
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

.feature-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.feature-hints:empty {
  display: none;
}

.path:hover {
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--line-hover);
  text-underline-offset: 3px;
}
</style>
