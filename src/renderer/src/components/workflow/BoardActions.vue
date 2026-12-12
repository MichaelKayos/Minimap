<script setup lang="ts">
/**
 * Was sich im Board anlegen lässt: „Neue Session“ startet die Standard-Vorlage
 * des Einstiegs `feature-session` (session-templates/05), Alt-Klick mit
 * Optionen; daneben der Schalter „Worktree“ (worktree-management/05) und „Neu“
 * für Ticket und Bug. Nur in einem aktiven Feature.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import type { TemplateChoice } from '../../workflow/template-picker'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'
import BoardNewMenu from './BoardNewMenu.vue'
import WorktreeSwitch from '../sessions/WorktreeSwitch.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const workflowTemplates = useWorkflowTemplatesStore()
const workflow = useWorkflowBoardStore()
const t = useMessages()

const boardTemplate = computed(() => workflowTemplates.defaultTemplate('feature-session'))
const picker = computed(() => t.value.workflow.templates.picker)
const context = computed(() => picker.value.forFeature(board.feature?.title ?? ''))
/** Solange Claude Code nicht bereit ist, ist der Start aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const sessionTitle = computed(
  () =>
    startup.sessionBlockText ??
    [picker.value.startWith(boardTemplate.value?.name ?? ''), boardTemplate.value?.description, picker.value.altHint]
      .filter(Boolean)
      .join('. ')
)

const subject = () => board.feature && { kind: 'board' as const, feature: board.feature }

function start(choice?: TemplateChoice): void {
  if (board.featureId) void workflow.startBoardSession(board.featureId, choice)
}

function startFromButton(event: MouseEvent): void {
  start(event.altKey ? workflowTemplates.optionsChoice('feature-session') : undefined)
}
</script>

<template>
  <div class="actions">
    <TemplateSplitButton
      v-if="boardTemplate"
      entry="feature-session"
      :subject="subject"
      :context="context"
      :disabled="!!startup.sessionBlock"
      @start="start"
    >
      <button
        type="button"
        class="button new-session main"
        :title="sessionTitle"
        :disabled="!!startup.sessionBlock"
        :aria-label="boardTemplate.name"
        @click="startFromButton"
      >
        <AppIcon name="terminal" /><span class="label">{{ boardTemplate.name }}</span>
      </button>
    </TemplateSplitButton>
    <WorktreeSwitch
      v-if="boardTemplate && board.featureId"
      :subject="{ feature: board.featureId }"
      :disabled="!!startup.sessionBlock"
    />
    <BoardNewMenu
      :light="!board.ticketPath"
      :disabled="false"
      @ticket="workflowDialogs.show({ kind: 'new-ticket' })"
      @bug="workflowDialogs.show({ kind: 'new-bug' })"
    />
  </div>
</template>

<style scoped>
/* Die Aktionen brechen nur als Gruppe um, nie ein einzelner Knopf. */
.board-page .actions {
  flex: none;
  flex-wrap: nowrap;
  align-items: center;
  margin-top: 2px;
}

/*
 * Beide Split-Buttons gleich hoch, auch wenn der helle fetter setzt: Die Höhe ist fest,
 * nicht aus Zeilenhöhe und Innenabstand gerechnet.
 */
.board-page .actions :deep(.button) {
  box-sizing: border-box;
  height: 34px;
  min-height: 34px;
  padding-block: 0;
}

.new-session .label {
  white-space: nowrap;
}

@container board (max-width: 520px) {
  .new-session .label {
    display: none;
  }
  .new-session {
    width: 34px;
    padding: 0;
  }
}
</style>
