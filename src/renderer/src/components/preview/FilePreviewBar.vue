<script setup lang="ts">
import { appShortcut as shortcut } from '../../app/shortcut'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import FileGlyph from '../explorer/FileGlyph.vue'
import SplitSessionButton from '../sessions/SplitSessionButton.vue'
import FilePaneMenu from './FilePaneMenu.vue'

/** Die Kopfzeile der Vorschau (`FilePreview.vue`): Name, Pfad, Darstellung oder Quelltext und die Knöpfe des Feldes. */
const props = defineProps<{
  path: string
  pane: PaneId
  /** Der Dateiname, wie die Datei heißt, und wie er sichtbar ist. */
  name: string
  label: string
  pathLabel: string
  dirty: boolean
  /** Der Wechsel zwischen Darstellung und Quelltext ist zu sehen. */
  modeSwitch: boolean
  split: boolean
  active: boolean
  sharedToolbar?: boolean
}>()
const emit = defineEmits<{ leave: [how: 'back' | 'close'] }>()
/** Bei Markdown und HTML: der Quelltext statt der Darstellung. */
const showSource = defineModel<boolean>('showSource', { required: true })

const handle = usePaneHandle(() => props.pane)
const t = useMessages()
</script>

<template>
  <header class="bar" :class="{ 'active-pane': split && active }" v-bind="handle">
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
      <h1 class="name" :title="label">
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
        <span v-if="dirty" class="unsaved">{{ t.files.editing.unsavedWord }} ·</span>
        <bdi class="path" :title="pathLabel">{{ pathLabel }}</bdi>
      </p>
    </div>
    <div class="preview-actions">
      <div v-if="modeSwitch" class="modes" role="group" :aria-label="t.files.preview.view">
        <button type="button" class="button" :aria-pressed="!showSource" @click="showSource = false">
          {{ t.files.preview.rendered }}
        </button>
        <button type="button" class="button" :aria-pressed="showSource" @click="showSource = true">
          {{ t.files.preview.source }}
        </button>
      </div>
      <SplitSessionButton :pane="pane" />
      <MaximizeButton :pane="pane" />
      <FilePaneMenu :path="path" :pane="pane" />
      <PaneCloseButton :pane="pane" :show-close="!!split" class="quiet square close" @close="emit('leave', 'close')" />
    </div>
  </header>
</template>

<style scoped>
.bar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 7px 12px;
  min-height: var(--header-height, 62px);
  box-sizing: border-box;
  padding: 9px 15px;
  white-space: nowrap;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.back {
  flex-shrink: 0;
}

.file-label {
  flex: 1 1 125px;
  min-width: 0;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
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
  gap: 4px;
  min-width: 0;
  margin: 3px 0 0;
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
  .path-line {
    display: none;
  }
}

/* Aktiv, wenn mehr als ein Feld offen ist: dieselbe Hervorhebung wie die Kopfzeile einer Session. */
.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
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

/* Gegen das Polster der Zeile: Schließen bleibt quadratisch (.square). */
.preview-actions .close {
  padding: 0;
}

.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.modes .button {
  min-height: 0;
  padding: 3px 6px;
  color: var(--muted);
  background: transparent;
  border-color: transparent;
}

.modes .button:hover {
  color: var(--text);
  background: var(--hover);
}

.modes .button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

@container (max-width: 280px) {
  .bar {
    gap: 5px 8px;
    padding: 8px;
  }
}
</style>
