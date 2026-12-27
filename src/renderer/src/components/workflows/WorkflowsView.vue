<script setup lang="ts">
import { computed, ref, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useWorkflowLibrary } from '../../composables/use-workflow-library'
import WorkflowHeading from './WorkflowHeading.vue'
import WorkflowLibraryBody from './WorkflowLibraryBody.vue'
import RunMonitor from './monitor/RunMonitor.vue'
import WorkflowEditor from './WorkflowEditor.vue'
import WorkflowTransferDialog from './transfer/WorkflowTransferDialog.vue'
import WorkflowActionDialog from './WorkflowActionDialog.vue'
import WorkflowSkillDialog from './WorkflowSkillDialog.vue'
import type { SkillMode } from '../../workflows/skill-dialog'
import { useWorkflowSkillsStore } from '../../stores/workflow-skills'
import { currentLanguage } from '../../composables/use-i18n'
import { useDomEvent } from '../../composables/use-dom-event'
import type { Language } from '../../../../shared/i18n'

const props = defineProps<{ environmentPath: string }>()
const emit = defineEmits<{ back: [] }>()
const library = useWorkflowLibrary(() => props.environmentPath)
const { store, target, selected, action, example, error, busy, frozen, show, close, submit, go, accept } = library
const transfer = ref<'import' | 'export'>()
function exportCurrent() {
  close()
  transfer.value = 'export'
}
function imported(file: string) {
  transfer.value = undefined
  void go(file)
}
/** Der Zustand der Skills für Zeilen und Menü, auch wenn eine Fassung direkt geöffnet ist (workflows/32). */
const skills = useWorkflowSkillsStore()
watch([() => store.listing.items, currentLanguage], ([items, language]) => void skills.refreshRows(items, language), {
  immediate: true
})
/** Ein Skill kann sich draußen ändern (Sitzung, `git pull`): beim Zurückkehren ins Fenster neu lesen (S4). */
useDomEvent('window', 'focus', () => void skills.reload())
/** Der Dialog des Skills öffnet aus dem Menü einer veröffentlichten Fassung (workflows/32). */
const skill = ref<{ mode: SkillMode; id: string; version: string; name: string; language: Language | undefined }>()
function openSkill(mode: SkillMode) {
  const definition = store.base?.definition
  close()
  if (!definition?.version) return
  const { id, version, name } = definition
  skill.value = { mode, id, version, name, language: skills.rows[id]?.language }
}
const editorActive = computed(() => !action.value && !transfer.value && !skill.value)
const heading = useTemplateRef('pageHeader')
function focus() {
  if (!action.value) heading.value?.focus()
}
onMounted(focus)
watch([target, selected], async ([next, doc], [previous, before]) => {
  if (next === previous && doc?.id === before?.id) return
  await nextTick()
  focus()
})
const editorKey = computed(() => store.base?.file ?? '')
/** Die Bibliothek führt zurück ins Raster; ein gewählter Workflow über die Kopfzeile der Seitenleiste (app-rahmen/66). */
function back() {
  emit('back')
}
</script>
<template>
  <RunMonitor v-if="target?.run" :key="target.run" :run-id="target.run" active />
  <section v-else class="page workflows" :class="{ 'has-back': !selected }">
    <WorkflowHeading ref="pageHeader" :library="library" @back="back" @import="transfer = 'import'" />
    <WorkflowEditor
      v-if="selected"
      :key="editorKey"
      :definition="selected"
      :editable="!frozen"
      :active="editorActive"
      @change="store.edit"
    />
    <WorkflowLibraryBody v-else :library="library" :environment-path="environmentPath" />
    <WorkflowTransferDialog
      v-if="transfer"
      :mode="transfer"
      :environment="environmentPath"
      @close="transfer = undefined"
      @imported="imported"
    />
    <WorkflowActionDialog
      v-if="action"
      :key="action"
      :action="action"
      :example="example"
      :busy="busy"
      :error="error"
      @transfer="exportCurrent"
      @skill="openSkill"
      @choose="show"
      @accept="accept"
      @submit="submit"
      @close="close"
    />
    <WorkflowSkillDialog
      v-if="skill"
      :mode="skill.mode"
      :id="skill.id"
      :version="skill.version"
      :name="skill.name"
      :initial-language="skill.language"
      @close="skill = undefined"
    />
  </section>
</template>
