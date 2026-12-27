<script setup lang="ts">
import { shallowRef, watch, ref, computed, useTemplateRef } from 'vue'
import type { WorkflowHistory } from '../../../../shared/workflows/edit'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowSimulation } from '../../composables/use-workflow-simulation'
import ServiceTestButton from './monitor/ServiceTestButton.vue'
import WorkflowAssistant from './assistant/WorkflowAssistant.vue'
import SimulationTools from './simulation/SimulationTools.vue'
import SimulationInspector from './simulation/SimulationInspector.vue'
import TriggerActivation from './triggers/TriggerActivation.vue'
import RunStartDialog from './monitor/RunStartDialog.vue'
import { useWorkflowsStore } from '../../stores/workflows'
import WorkflowCanvas from './WorkflowCanvas.vue'

const assistant = ref(false)
const store = useWorkflowsStore()
const starting = ref(false)
const sourceFile = computed(() => store.base?.file ?? '')
const blocked = computed(() => !store.canStart || !props.active || enabled.value)
const props = defineProps<{ definition: WorkflowDefinition; active: boolean; editable: boolean }>()
const emit = defineEmits<{ change: [definition: WorkflowDefinition] }>()
const history = shallowRef<WorkflowHistory>({ present: props.definition, past: [], future: [] })
const selectedId = ref<string>()
watch(
  () => props.definition,
  (next) => {
    if (next !== history.value.present) history.value = { ...history.value, present: next }
  }
)
function update(next: WorkflowHistory) {
  if (!props.editable || enabled.value) return
  history.value = next
  emit('change', next.present)
}

const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.simulation)
const simulation = useWorkflowSimulation(
  () => history.value.present,
  () => props.active
)
const { enabled, sample, doc, statuses } = simulation
const canvas = useTemplateRef('canvas')
const parallel = useTemplateRef('parallel')
const sampleId = ref<string>()
const showingSample = computed(() => enabled.value && sample.value)
const sampleHistory = computed<WorkflowHistory>(() => ({ present: doc.value, past: [], future: [] }))
const simulationHere = computed(() => enabled.value && !showingSample.value)
const canEdit = computed(() => props.editable && !enabled.value)
const canvasActive = computed(() => props.active && !showingSample.value)
const shownStatuses = computed(() => (simulationHere.value ? statuses.value : {}))
function locate(id: string) {
  assistant.value = false
  void canvas.value?.focusElement(id)
}
</script>
<template>
  <section class="workflow-editor">
    <WorkflowAssistant
      v-if="assistant"
      :history="history"
      :selected-id="selectedId"
      :editable="editable"
      @change="update"
      @close="assistant = false"
      @focus="locate"
    />
    <div class="modes">
      <button class="button quiet" type="button" :aria-pressed="!enabled" data-mode="design" @click="enabled = false">
        {{ labels.design }}
      </button>
      <button
        v-if="!enabled"
        type="button"
        class="button quiet"
        data-mode="assistant"
        :disabled="!active"
        @click="assistant = true"
      >
        {{ t.workflows.canvas.assistant.title }}
      </button>
      <button class="button quiet" type="button" :aria-pressed="enabled" data-mode="simulate" @click="enabled = true">
        {{ labels.simulate }}
      </button>
      <button
        v-if="definition.version && !enabled"
        type="button"
        data-action="run"
        class="button primary"
        :disabled="!store.canStart || !active"
        @click="starting = true"
      >
        {{ t.workflows.monitor.start }}
      </button>
      <ServiceTestButton
        :definition="definition"
        :selected-id="selectedId"
        :disabled="blocked"
        :file="sourceFile"
        :simulating="enabled"
      />
      <TriggerActivation
        v-if="definition.version && !enabled"
        :definition="definition"
        :file="sourceFile"
        :disabled="blocked"
      />
      <span v-if="enabled">{{ labels.testData }}</span>
    </div>
    <RunStartDialog
      v-if="starting"
      :definition="definition"
      :file="sourceFile"
      :disabled="blocked"
      @close="starting = false"
    />
    <SimulationTools v-if="enabled" :simulation="simulation" />
    <WorkflowCanvas
      v-show="!showingSample"
      ref="canvas"
      :key="history.present.id"
      :history="history"
      v-model:selected-id="selectedId"
      :editable="canEdit"
      :active="canvasActive"
      :statuses="shownStatuses"
      @update:history="update"
    >
      <template v-if="simulationHere" #inspector>
        <SimulationInspector :simulation="simulation" :selected-id="selectedId" @focus="canvas?.focusElement($event)" />
      </template>
    </WorkflowCanvas>
    <!-- Wie im Entwurf läuft der Paralleltest bei einem linearen Modell am Review-Beispiel. -->
    <WorkflowCanvas
      v-if="showingSample"
      ref="parallel"
      :history="sampleHistory"
      :editable="false"
      :active="active"
      :statuses="statuses"
      v-model:selected-id="sampleId"
    >
      <template #inspector
        ><SimulationInspector :simulation="simulation" :selected-id="sampleId" @focus="parallel?.focusElement($event)"
      /></template>
    </WorkflowCanvas>
  </section>
</template>
<style scoped>
.workflow-editor {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.modes {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line);
}
.modes [aria-pressed='true'] {
  background: var(--accent-bg);
  color: var(--accent);
}
.modes span {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
