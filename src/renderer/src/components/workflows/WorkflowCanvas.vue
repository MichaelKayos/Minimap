<script setup lang="ts">
import { computed, markRaw, ref } from 'vue'
import type { WorkflowHistory } from '../../../../shared/workflows/edit'
import WorkflowInspector from './inspector/WorkflowInspector.vue'
import WorkflowSelection from './WorkflowSelection.vue'
import WorkflowTools from './WorkflowTools.vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowFit } from '../../composables/use-workflow-fit'
import { useWorkflowEditor } from '../../composables/use-workflow-editor'
import { elements, type ElementKind } from '../../workflows/diagram'
import CanvasSurface from '../canvas/CanvasSurface.vue'
import AppIcon from '../ui/AppIcon.vue'
import WorkflowElementFields from './WorkflowElementFields.vue'
import WorkflowMark from './WorkflowMark.vue'
import WorkflowShape from './WorkflowShape.vue'
import WorkflowSequence from './WorkflowSequence.vue'

const props = withDefaults(defineProps<{ editable?: boolean; active?: boolean; statuses?: Record<string, string> }>(), {
  editable: true,
  active: true,
  statuses: () => ({})
})
const history = defineModel<WorkflowHistory>('history', { required: true })
const selectedId = defineModel<string | undefined>('selectedId')
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas)
const editor = useWorkflowEditor({
  history,
  selectedId,
  editable: () => props.editable,
  active: () => props.active,
  statuses: () => props.statuses
})
const {
  root,
  inspector,
  palette,
  inspecting,
  invalid,
  source,
  appending,
  doc,
  marker,
  controller,
  commit,
  add,
  fit,
  open,
  focusElement,
  key,
  cancel
} = editor
const notice = computed(() =>
  invalid.value
    ? labels.value.invalid
    : appending.value
      ? labels.value.append
      : source.value
        ? labels.value.target
        : undefined
)
const disabled = (kind: ElementKind) => appending.value && (kind === 'start' || kind === 'lane')
const nodeTypes = { process: markRaw(WorkflowShape) }
const edgeTypes = { sequence: markRaw(WorkflowSequence) }
const { manual, reset } = useWorkflowFit(controller, fit)
const zoom = computed(() => controller.flow.viewport.value.zoom)
const dragging = ref<ElementKind>()
function drag(event: DragEvent, kind: ElementKind) {
  dragging.value = kind
  event.dataTransfer?.setData('application/x-minimap-element', kind)
}
function drop(event: DragEvent) {
  if (!dragging.value || !props.editable) return
  const point = controller.flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  void add(dragging.value, point)
  dragging.value = undefined
}
defineExpose({ focusElement, fit })
</script>
<template>
  <section ref="root" class="editor" tabindex="-1" :aria-label="t.workflows.title" @keydown="key">
    <WorkflowTools :editor="editor" :history="history" :editable="editable" />
    <div class="shell">
      <aside v-if="palette && editable" class="palette" :aria-label="labels.elements">
        <strong>{{ appending ? labels.append : labels.elements }}</strong>
        <button
          v-for="kind in elements"
          :key="kind"
          type="button"
          class="button quiet"
          :data-kind="kind"
          :title="labels.kinds[kind]"
          :aria-label="labels.kinds[kind]"
          draggable="true"
          :disabled="disabled(kind)"
          @dragstart="drag($event, kind)"
          @dragend="dragging = undefined"
          @click="add(kind)"
        >
          <WorkflowMark :kind="kind" /><span class="element-label">{{ labels.kinds[kind] }}</span>
        </button>
      </aside>
      <div
        class="stage"
        :style="{ '--workflow-zoom': zoom }"
        @wheel.capture="manual"
        @pointermove.capture="manual"
        :class="{ compact: zoom < 0.65 }"
        @dragover.prevent
        @drop.prevent="drop"
      >
        <CanvasSurface
          :controller="controller"
          :node-types="nodeTypes"
          :edge-types="edgeTypes"
          @node-double-click="open($event.node.id)"
        >
          <template #markers>
            <svg width="0" height="0" aria-hidden="true">
              <defs>
                <marker :id="marker" markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto">
                  <path d="M0 0 L8 4 L0 8 Z" fill="var(--muted)" />
                </marker>
              </defs>
            </svg>
          </template>
        </CanvasSurface>
        <div v-if="notice" class="message" role="status">
          {{ notice }}
          <button class="button quiet" type="button" :aria-label="labels.close" @click="cancel">
            <AppIcon name="close" />
          </button>
        </div>
        <div class="zoom">
          <button
            type="button"
            class="button quiet"
            :aria-label="labels.zoomOut"
            @click="
              manual($event);
              controller.flow.zoomOut()
            "
          >
            −
          </button>
          <span>{{ Math.round(zoom * 100) }}%</span>
          <button
            type="button"
            class="button quiet"
            :aria-label="labels.zoomIn"
            @click="
              manual($event);
              controller.flow.zoomIn()
            "
          >
            <AppIcon name="plus" />
          </button>
          <button type="button" class="button quiet" @click="reset">{{ labels.fit }}</button>
        </div>
      </div>
      <aside
        v-if="inspecting"
        ref="inspector"
        class="inspector form-dialog"
        tabindex="-1"
        :aria-label="labels.inspector"
      >
        <strong>{{ labels.inspector }}</strong>
        <WorkflowSelection v-if="editable" :editor="editor" />
        <WorkflowElementFields
          :doc="doc"
          :selected-id="selectedId"
          :editable="editable"
          @change="commit"
          @open="open"
        />
        <slot name="inspector" :selected-id="selectedId">
          <WorkflowInspector :doc="doc" :selected-id="selectedId" :editable="editable" @change="commit" />
        </slot>
      </aside>
    </div>
  </section>
</template>
<style scoped>
.editor,
.stage,
.shell {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}
.editor {
  flex-direction: column;
  container-type: inline-size;
}
.message,
.zoom {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.stage {
  position: relative;
  overflow: hidden;
}
.palette,
.inspector {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow: auto;
  background: var(--sidebar);
  padding: 14px;
  min-width: 0;
}
.palette {
  width: 168px;
  border-right: 1px solid var(--line);
}
.inspector {
  width: 260px;
  border-left: 1px solid var(--line);
}
.palette button {
  justify-content: flex-start;
  white-space: normal;
  text-align: start;
}
.zoom,
.message {
  position: absolute;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 4px;
  left: 12px;
  bottom: 12px;
  z-index: 5;
}
.message {
  top: 12px;
  bottom: auto;
}
.compact :deep(.shape:not(.lane) .caption) {
  display: none;
}
.compact :deep(.symbol) {
  font-size: var(--text-display);
}
.stage :deep(.vue-flow__node) {
  background: transparent;
  border: 0;
  color: inherit;
}
.compact :deep(.status) {
  position: absolute;
  top: calc(100% + 6px);
  max-width: none;
  overflow: visible;
  background: var(--base);
  padding-inline: 3px;
}
@container (max-width: 980px) {
  .palette {
    width: 38px;
    align-items: center;
    padding: 8px;
    gap: 3px;
  }
  .palette button {
    padding: 7px;
    justify-content: center;
    font-size: var(--text-l);
    flex-shrink: 0;
  }
  .palette strong,
  .element-label {
    display: none;
  }
  .inspector {
    width: 228px;
  }
}
@container (max-width:760px) {
  .shell {
    flex-direction: column;
  }
  .palette,
  .inspector {
    width: auto;
    max-height: 32%;
    border: 0;
  }
  .palette {
    flex-direction: row;
    align-items: center;
  }
  .palette button {
    white-space: nowrap;
    flex-shrink: 0;
  }
}
</style>
