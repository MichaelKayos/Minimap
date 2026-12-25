<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useKeys } from '../../composables/use-keys'
import { useDrawerStore } from '../../stores/drawer'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { appShortcut as shortcut } from '../../app/shortcut'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useViewPanesStore } from '../../stores/view-panes'
import PaneMenu from '../frame/PaneMenu.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import FileGlyph from '../explorer/FileGlyph.vue'
import SplitSessionButton from '../sessions/SplitSessionButton.vue'
import WorktreeDiffButton from '../sessions/WorktreeDiffButton.vue'
import FilePreviewModes from './FilePreviewModes.vue'
import FilePaneMenu from './FilePaneMenu.vue'

/**
 * Die Kopfzeile der Vorschau (`FilePreview.vue`): Name, Pfad, Darstellung oder Quelltext und die Knöpfe des Feldes.
 * Rahmen und Name wie in der Worktree-Kopie eines Tickets (`preview-bar`, `preview-name` in styles/components.css).
 */
const props = defineProps<{
  path: string
  pane: PaneId
  /** Der Dateiname, wie die Datei heißt, und wie er sichtbar ist. */
  name: string
  label: string
  pathLabel: string
  dirty: boolean
  markdown: boolean
  saving: boolean
  editable: boolean
  /** Der Wechsel zwischen Darstellung und Quelltext ist zu sehen. */
  modeSwitch: boolean
  split: boolean
  active: boolean
  sharedToolbar?: boolean
}>()
const emit = defineEmits<{ leave: [how: 'back' | 'close']; reload: [] }>()
/** Bei Markdown und HTML: der Quelltext statt der Darstellung. */
const showSource = defineModel<boolean>('showSource', { required: true })

const mode = defineModel<'read' | 'split' | 'source'>('mode', { default: 'read' })
const handle = usePaneHandle(() => props.pane)
const t = useMessages()
const mainViewPanes = useViewPanesStore()
const showClose = computed(() => props.split || mainViewPanes.canClosePane(props.pane))
const showSaveStatus = computed(() => props.markdown && props.editable)
const saveStatus = computed(() => {
  const labels = t.value.files.editing
  if (props.saving) return labels.savingWord
  return props.dirty ? labels.unsavedWord : labels.savedWord
})
const focus = useDocumentFocusStore()
const drawer = useDrawerStore()
const focused = computed(() => focus.pane === props.pane)
const keys = commandKeys(api.host.id, 'document-focus')

function toggleFocus(): void {
  if (focused.value) focus.exit()
  else focus.enter(props.pane)
}

useKeys({
  'document-focus': () => {
    if (!props.markdown || !props.active || drawer.visible || drawer.rightDrawerVisible) return false
    toggleFocus()
    return true
  }
})

onBeforeUnmount(() => {
  if (focused.value) focus.exit(false)
})
</script>

<template>
  <header class="bar preview-bar" :class="{ 'active-pane': split && active, 'document-bar': markdown }" v-bind="handle">
    <div class="identity">
      <button
        v-if="!sharedToolbar"
        type="button"
        class="button back"
        :title="shortcut.titled(t.files.preview.backTitle, 'go-backToGrid')"
        @click="emit('leave', 'back')"
      >
        {{ t.files.preview.back }}
      </button>
      <div class="file-label">
        <h1 class="name preview-name" :title="label">
          <FileGlyph :name="name" /><bdi>{{ label }}</bdi
          ><span
            v-if="dirty"
            class="dirty"
            role="img"
            :aria-label="t.files.editing.unsavedMark"
            :title="t.files.editing.unsavedMark"
            >*</span
          >
        </h1>
        <p class="path-line">
          <span v-if="showSaveStatus" role="status" :class="{ unsaved: dirty }">{{ saveStatus }}</span>
          <span v-else-if="dirty" class="unsaved">{{ t.files.editing.unsavedWord }} ·</span>
          <bdi class="path" :title="pathLabel">{{ pathLabel }}</bdi>
        </p>
      </div>
    </div>
    <div class="preview-actions">
      <FilePreviewModes v-if="modeSwitch" v-model:mode="mode" v-model:show-source="showSource" :markdown="markdown" />
      <div class="tools">
        <slot v-if="markdown" name="document-actions" />
        <button
          v-if="markdown"
          type="button"
          class="button quiet square document-focus"
          :aria-label="t.files.preview.focusMode"
          :title="`${t.files.preview.focusMode} (${keyLabel(keys)})`"
          :aria-pressed="focused"
          :aria-keyshortcuts="ariaKeys(keys)"
          @click="toggleFocus"
        >
          <svg class="line-icon small" viewBox="0 0 16 16" aria-hidden="true">
            <path v-if="focused" d="M2 5h3V2m6 0v3h3M2 11h3v3m6 0v-3h3" />
            <path v-else d="M2 6V2h4m4 0h4v4M2 10v4h4m4 0h4v-4" />
          </svg>
        </button>
        <template v-if="!focused">
          <WorktreeDiffButton :path="path" />
          <SplitSessionButton class="split-action" :pane="pane" />
          <MaximizeButton :pane="pane" />
          <div v-if="markdown" class="compact-pane"><PaneMenu :pane="pane" icon="panel" /></div>
          <FilePaneMenu :path="path" :pane="pane" @reload="emit('reload')" />
          <PaneCloseButton :pane="pane" :show-close="showClose" class="close" @close="emit('leave', 'close')" />
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.back {
  flex-shrink: 0;
}

/* Name und Pfad in einer Zeile: Der Pfad kürzt zuerst, dann der Name; der Speicherstand bleibt ein Wort. */
.file-label {
  display: flex;
  flex: 1 1 125px;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.name {
  flex: 0 1 auto;
  min-width: 0;
}

.dirty {
  flex-shrink: 0;
  color: var(--amber);
}

.name bdi,
.path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.path-line {
  display: flex;
  flex: 0 1000 auto;
  gap: 4px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.unsaved {
  flex: none;
  color: var(--text);
}

.path {
  display: block;
}

/* Unter 390 px bleibt der Name; „ungespeichert“ und der Pfad fallen weg wie Model und Ort einer Session. */
@container (max-width: 390px) {
  .bar:not(.document-bar) .path-line {
    display: none;
  }
}

.preview-actions {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  margin-left: auto;
}

.preview-actions .button {
  min-height: 29px;
  padding: 4px 7px;
  font-size: var(--text-s);
}

/* Gegen das Polster der Zeile: Die Knöpfe nur mit Symbol bleiben quadratisch (.square). */
.preview-actions .square {
  padding: 0;
}

/* Die Knöpfe bleiben in der Zeile; erst unter 280 px brechen sie um, statt aus dem Feld zu laufen. */
.bar:not(.document-bar) .preview-actions {
  flex-shrink: 0;
}

/*
 * Bricht die Zeile hier um, halten die Knöpfe 4 px Abstand zum Rand. In einer Zeile passt das noch in die
 * 40 px der Kopfzeile, weil „Zurück“ so niedrig wird wie die übrigen Knöpfe (29 px).
 */
@container (max-width: 280px) {
  .bar {
    gap: 4px 8px;
    padding: 4px 8px;
  }

  .back {
    min-height: 29px;
  }

  .bar:not(.document-bar) .preview-actions {
    flex-shrink: 1;
  }
}

.identity,
.tools {
  display: contents;
}

.compact-pane {
  display: none;
}

.document-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
}

.document-bar .identity,
.document-bar .tools {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 6px;
}

.document-bar .preview-actions {
  display: contents;
}

.document-bar .tools {
  grid-column: 3;
  justify-self: end;
}

/* Im Dokument bleibt der Pfad sichtbar: Er kürzt mit dem Namen, nicht vor ihm. */
.document-bar .path-line {
  flex-shrink: 1;
}

.document-bar [role='status'] {
  flex: none;
  color: var(--text);
}

.document-bar [role='status']::after {
  content: ' ·';
  color: var(--muted);
}

@container (width < 900px) {
  .document-bar {
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 8px;
    padding-inline: 10px;
  }
}

@container (width < 600px) {
  .compact-pane {
    display: flex;
  }

  .document-bar .split-action {
    display: none;
  }
}
@container (width < 740px) {
  .document-bar {
    grid-template-columns: minmax(0, 1fr) auto;
    padding-block: 4px;
  }

  .document-bar .modes {
    grid-row: 2;
    grid-column: 1 / -1;
    justify-self: center;
  }

  .document-bar .tools {
    grid-column: 2;
    gap: 2px;
  }

  .document-bar .tools :deep(.button) {
    padding-inline: 4px;
    min-width: 28px;
  }
}

/* Der Name bleibt als Ziehgriff frei, auch wenn neben den Werkzeugen kein Platz ist. */
@container (width < 500px) {
  .document-bar {
    grid-template-columns: minmax(0, 1fr);
    padding: 6px 8px;
    gap: 4px;
  }
  .document-bar .tools {
    grid-column: 1;
    justify-self: center;
    justify-content: center;
    flex-wrap: wrap;
  }
}

@container (width < 280px) {
  .document-bar .tools :deep(.button) {
    width: 26px;
    min-width: 26px;
    padding: 0;
  }
  .document-bar .modes :deep(.button) {
    padding-inline: 4px;
  }
}
.document-focus[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
</style>
