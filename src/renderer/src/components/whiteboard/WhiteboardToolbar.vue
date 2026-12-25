<script setup lang="ts">
/** Die Leiste des Whiteboards unten in der Mitte: Werkzeug, Farbe, zurücknehmen, leeren, öffnen, speichern, schließen. */
import { onBeforeUpdate, onUpdated, useTemplateRef } from 'vue'
import { INKS } from '../../../../shared/whiteboard/board'
import { useMessages } from '../../composables/use-i18n'
import type { WhiteboardStorage } from '../../composables/use-whiteboard-files'
import { whiteboardReasonText } from '../../whiteboard/file-texts'
import { TOOLS, type Tool } from '../../whiteboard/tools'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{
  empty: boolean
  undoable: boolean
  storage?: WhiteboardStorage | undefined
  /** „Im Editor öffnen“ steht da, solange eine Erweiterung es anbietet. */
  editor: boolean
}>()
const tool = defineModel<Tool>('tool', { required: true })
const color = defineModel<string>('color', { required: true })
/** `focusLost`: Der Knopf mit dem Fokus hat sich gesperrt. */
const emit = defineEmits<{ undo: []; clear: []; open: []; save: []; edit: []; close: []; focusLost: [] }>()

const t = useMessages()
const ICONS = { laser: 'laser', pen: 'rename', arrow: 'drawArrow' } as const

// Vor der Änderung merken: Der Browser nimmt einem gesperrten Knopf den Fokus.
const root = useTemplateRef('root')
let focused: Element | null = null
onBeforeUpdate(() => (focused = document.activeElement))
onUpdated(() => {
  if (focused && root.value?.contains(focused) && focused.matches(':disabled')) emit('focusLost')
})
</script>

<template>
  <div ref="root" class="tools" role="toolbar" :aria-label="t.whiteboard.board" @pointerdown.stop @dblclick.stop>
    <button
      v-for="{ id, key } in TOOLS"
      :key="id"
      type="button"
      class="icon-button square"
      :aria-label="t.whiteboard.tools[id]"
      :title="`${t.whiteboard.tools[id]} (${key})`"
      :aria-pressed="tool === id"
      @click="tool = id"
    >
      <AppIcon :name="ICONS[id]" />
    </button>
    <i class="line"></i>
    <button
      v-for="(ink, name) in INKS"
      :key="name"
      type="button"
      class="ink"
      :style="{ '--ink': ink }"
      :aria-label="t.whiteboard.inks[name]"
      :title="t.whiteboard.inks[name]"
      :aria-pressed="color === ink"
      :disabled="tool === 'laser'"
      @click="color = ink"
    ></button>
    <i class="line"></i>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.whiteboard.undo"
      :title="t.whiteboard.undo"
      :disabled="!undoable"
      @click="emit('undo')"
    >
      <AppIcon name="undo" />
    </button>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.whiteboard.clear"
      :title="t.whiteboard.clear"
      :disabled="empty"
      @click="emit('clear')"
    >
      <AppIcon name="trash" />
    </button>
    <template v-if="storage">
      <i class="line"></i>
      <button
        type="button"
        class="icon-button square"
        :aria-label="t.whiteboard.open"
        :title="t.whiteboard.open"
        @click="emit('open')"
      >
        <AppIcon name="folder" />
      </button>
      <span v-if="storage.name" class="name" :title="storage.name">{{ storage.name }}</span>
      <span v-if="storage.cards" class="cards">{{ t.whiteboard.cards(storage.cards) }}</span>
      <span class="word" role="status">{{ storage.state && t.whiteboard[storage.state] }}</span>
      <button type="button" class="button small" :disabled="storage.state !== 'unsaved'" @click="emit('save')">
        {{ t.files.editing.save }}
      </button>
      <button
        v-if="editor"
        type="button"
        class="icon-button square"
        :aria-label="t.whiteboard.openInEditor"
        :title="t.whiteboard.openInEditor"
        :disabled="!storage.state"
        @click="emit('edit')"
      >
        <AppIcon name="canvas" />
      </button>
    </template>
    <i class="line"></i>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.whiteboard.close"
      :title="`${t.whiteboard.close} (Esc)`"
      @click="emit('close')"
    >
      <AppIcon name="close" />
    </button>
    <p v-if="storage?.problem" class="problem" role="alert">{{ whiteboardReasonText(storage.problem, t) }}</p>
  </div>
</template>

<style scoped>
.tools {
  position: absolute;
  bottom: 16px;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  max-width: calc(100% - 24px);
  padding: 5px;
  background: var(--sidebar);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  cursor: default;
  transform: translateX(-50%);
}

.ui-icon {
  width: 18px;
  height: 18px;
}

.icon-button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

.line {
  flex: none;
  width: 1px;
  height: 20px;
  margin-inline: 4px;
  background: var(--line);
}

.ink {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  background: none;
  border: 2px solid transparent;
  border-radius: var(--radius-round);
  cursor: pointer;
}

.ink::before {
  width: 16px;
  height: 16px;
  background: var(--ink);
  border-radius: var(--radius-round);
  content: '';
}

.ink:disabled {
  cursor: default;
  opacity: 0.35;
}

.ink[aria-pressed='true']:not(:disabled) {
  border-color: var(--accent);
}

.name,
.cards,
.word {
  font-size: var(--text-s);
  white-space: nowrap;
}

.name {
  min-width: 0;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cards,
.word {
  padding-inline: 2px 4px;
  color: var(--muted);
}

.word:empty {
  padding: 0;
}

/* Warum das Speichern nicht ging, über der Leiste. */
.problem {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  margin: 0;
  padding: 6px 10px;
  color: var(--red);
  font-size: var(--text-s);
  background: var(--sidebar);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}
</style>
