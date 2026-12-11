<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { StoredLayout } from '../../../../shared/contract/stored-layout'
import { useMessages } from '../../composables/use-i18n'
import type { NameRequest } from '../../composables/use-workspace-picker-actions'
import { layoutPreview, previewCounts, workspaceShapes } from '../../frame/workspace-switcher'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import WorkspaceMiniature from './WorkspaceMiniature.vue'

const props = defineProps<{
  request: NameRequest
  sourceName: string
  folderName: string
  busy: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; save: [name: string, layout?: StoredLayout] }>()
const t = useMessages()
const w = computed(() => t.value.workspace)
const field = useTemplateRef('field')
const initialName = props.request.entry?.name ?? ''
const name = ref(props.request.purpose === 'duplicate' ? w.value.copyName(initialName) : initialName)
const editing = computed(() => props.request.purpose === 'edit')
const hasShapes = computed(() => editing.value || props.request.purpose === 'new')
const hasPreview = computed(() => props.request.purpose === 'view' || props.request.purpose === 'preset')
const custom = computed(() => editing.value && props.request.layout)
const shapes = computed(() =>
  custom.value ? [{ key: 'current' as const, layout: custom.value }, ...workspaceShapes] : workspaceShapes
)
const selection = shallowRef<StoredLayout>(
  editing.value && props.request.layout ? props.request.layout : workspaceShapes[3].layout
)
const preview = computed(() => (props.request.layout ? layoutPreview(props.request.layout) : undefined))
const counts = computed(() => previewCounts(preview.value))

onMounted(() => field.value?.select())
watch(
  () => props.error,
  (error) => {
    if (error) field.value?.focus()
  }
)
</script>

<template>
  <ModalDialog
    class="modal-dialog workspace-name"
    aria-labelledby="workspace-name-title"
    :busy="busy"
    @close="emit('close')"
  >
    <form class="workspace-name-form" @submit.prevent="emit('save', name, hasShapes ? selection : undefined)">
      <header class="dialog-heading">
        <h1 id="workspace-name-title">{{ w.names[request.purpose] }}</h1>
        <button
          type="button"
          class="button quiet close"
          :aria-label="t.sessionDialogs.cancel"
          :disabled="busy"
          @click="emit('close')"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div class="workspace-name-body">
        <label class="workspace-name-field">
          {{ w.name }}
          <input
            ref="field"
            v-model="name"
            type="text"
            maxlength="100"
            autocomplete="off"
            autofocus
            :readonly="busy"
            :aria-describedby="error ? 'workspace-name-error' : undefined"
          />
        </label>
        <div v-if="hasShapes" class="workspace-shapes" role="group" :aria-label="w.shapeLabel">
          <button
            v-for="shape in shapes"
            :key="shape.key"
            type="button"
            class="button workspace-shape"
            :aria-pressed="selection === shape.layout"
            :disabled="busy"
            @click="selection = shape.layout"
          >
            <WorkspaceMiniature :layout="layoutPreview(shape.layout)" />
            <span>{{ w.shapes[shape.key] }}</span>
          </button>
        </div>
        <div v-if="hasPreview && preview" class="workspace-name-preview">
          <WorkspaceMiniature :layout="preview" :contents="request.purpose === 'view'" />
          <div>
            <strong :title="sourceName">{{ sourceName }}</strong>
            <template v-if="request.purpose === 'view'">
              <span>{{ w.occupied(counts.used, counts.total) }}</span>
              <span>{{ w.source(folderName) }}</span>
            </template>
            <span v-else>{{ w.count(counts.total) }} · {{ w.geometry }}</span>
          </div>
        </div>
        <p v-if="error" id="workspace-name-error" class="workspace-name-error" role="alert">{{ error }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button" :disabled="busy" @click="emit('close')">
          {{ t.sessionDialogs.cancel }}
        </button>
        <button type="submit" class="button primary" :disabled="busy">
          {{ request.purpose === 'duplicate' ? w.duplicateSubmit : w.submit }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.workspace-name {
  width: min(495px, calc(100vw - 24px));
  overflow: auto;
}

.workspace-name-body {
  display: grid;
  gap: 12px;
  padding: 14px 16px;
}

.workspace-name-field {
  display: grid;
  gap: 4px;
  font-size: var(--text-s);
}

.workspace-shapes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(99px, 100%), 1fr));
  gap: 6px;
}

.workspace-shape {
  display: grid;
  min-width: 0;
  min-height: 74px;
  align-content: center;
  justify-items: center;
  gap: 6px;
  padding: 6px;
  white-space: normal;
  overflow-wrap: anywhere;
}

.workspace-shape[aria-pressed='true'] {
  border-color: var(--line-accent);
  background: var(--accent-bg);
}

.workspace-shape .workspace-miniature {
  width: 53px;
  height: 34px;
}

.workspace-name-preview {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.workspace-name-preview .workspace-miniature {
  width: 60px;
  height: 42px;
}

.workspace-name-preview div {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.workspace-name-preview span {
  color: var(--muted);
}

.workspace-name-error {
  margin: 0;
  color: var(--red);
}
</style>
