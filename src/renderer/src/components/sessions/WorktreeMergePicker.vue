<script setup lang="ts">
/**
 * Die Auswahl der Vorlage von „Zusammenführen …“ (worktree-management/10, Q16):
 * Einstieg `worktree`, vorgewählt „Worktree zusammenführen“, gefüllt mit Name,
 * Branch und Basis des Worktrees. „Starten“ startet die Session gleich im
 * Worktree. Ohne „Mit Optionen…“: Der Dialog „Neue Session“ setzte den Absatz
 * „merge nicht selbst“ (worktree-management/07) darunter, das Gegenteil des Auftrags.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { mergeSubject } from '../../sessions/worktree-merge'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import type { TemplateChoice } from '../../workflow/template-picker'
import { useWorktreesStore } from '../../stores/worktrees'
import { useNewSessionStore } from '../../stores/new-session'
import { templatePreset } from '../../sessions/dialog-preset'
import TemplatePicker from '../workflow/TemplatePicker.vue'

const props = defineProps<{ path: string }>()

const t = useMessages()
const store = useWorktreesStore()
const workflow = useWorkflowTemplatesStore()

const subject = computed(() =>
  mergeSubject(
    props.path,
    store.worktrees.find(({ path }) => path === props.path)
  )
)

function start(choice: TemplateChoice): void {
  if (choice.template.agent) {
    const prompt = workflow.promptOf(choice, subject.value)
    store.closeMerge()
    useNewSessionStore().openDialog({
      name: choice.template.name,
      prompt,
      worktree: props.path,
      ...templatePreset(choice.template),
      merge: true
    })
    return
  }
  void store.startMerge(choice.template.name, workflow.promptOf(choice, subject.value))
}
</script>

<template>
  <TemplatePicker
    entry="worktree"
    :subject="subject"
    :context="t.workflow.templates.picker.forWorktree(subject.worktree.name)"
    @close="store.closeMerge"
    @start="start"
  />
</template>
