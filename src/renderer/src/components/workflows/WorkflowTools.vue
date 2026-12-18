<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowHistory } from '../../../../shared/workflows/edit'
import { validateWorkflow } from '../../../../shared/workflows/validation'
import type { useWorkflowEditor } from '../../composables/use-workflow-editor'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{
  editor: ReturnType<typeof useWorkflowEditor>
  history: WorkflowHistory
  editable: boolean
}>()
const { palette, inspecting, doc, focusElement, tools } = props.editor
const { parent, showScope, checking, contents, step, layout } = tools
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas)
const findings = computed(() => validateWorkflow(doc.value).findings)
function findingName(id: string) {
  const item = doc.value.nodes.find((n) => n.id === id)
  return item?.name || (item ? labels.value.kinds[item.kind] : doc.value.name)
}
</script>
<template>
  <div class="strip">
    <button v-if="parent" class="button quiet" type="button" @click="showScope(parent.parentId)">
      <AppIcon name="back" />{{ parent.name || labels.kinds.subprocess }}
    </button>
    <template v-if="editable">
      <button type="button" class="button quiet" :aria-pressed="palette" @click="palette = !palette">
        <AppIcon name="panel" />{{ labels.elements }}
      </button>
      <button type="button" class="button quiet" :disabled="!history.past.length" @click="step('undo')">
        {{ labels.undo }}
      </button>
      <button type="button" class="button quiet" :disabled="!history.future.length" @click="step('redo')">
        {{ labels.redo }}
      </button>
      <button type="button" class="button quiet" :disabled="!contents.length" @click="layout">
        {{ labels.layout }}
      </button>
      <button type="button" class="button quiet" :aria-pressed="checking" @click="checking = !checking">
        {{ labels.validate }}
      </button>
    </template>
    <button type="button" class="button quiet" :aria-pressed="inspecting" @click="inspecting = !inspecting">
      <AppIcon name="settings" />{{ labels.inspector }}
    </button>
  </div>
  <div v-if="checking" class="checks">
    <span v-if="!findings.length" role="status">{{ labels.valid }}</span>
    <button
      v-for="issue in findings"
      :key="issue.elementId + issue.code"
      type="button"
      class="button quiet"
      @click="focusElement(issue.elementId)"
    >
      {{ findingName(issue.elementId) }} · {{ labels.findings[issue.code] }}
    </button>
  </div>
</template>
<style scoped>
.strip,
.checks {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
}
.checks {
  max-height: 100px;
  overflow: auto;
}
</style>
