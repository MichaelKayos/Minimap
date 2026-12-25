<script setup lang="ts">
/** Die eine Leiste beider Whiteboards, unten in der Mitte: Werkzeug, Farbe, zurücknehmen, leeren, öffnen, speichern, schließen. */
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { INKS, type Tool } from './board'
import DraftIcon from './DraftIcon.vue'
import { useTexts } from './texte'

defineProps<{
  storable: boolean
  empty: boolean
  undoable: boolean
  saved: boolean
  savable: boolean
  name: string | undefined
}>()
const tool = defineModel<Tool>('tool', { required: true })
const color = defineModel<string>('color', { required: true })
const emit = defineEmits<{ undo: []; clear: []; open: []; save: []; close: [] }>()

const t = useTexts()
const TOOLS: { id: Tool; key: string }[] = [
  { id: 'laser', key: 'L' },
  { id: 'pen', key: 'P' },
  { id: 'arrow', key: 'A' }
]
</script>

<template>
  <div class="tools" role="toolbar" :aria-label="t.board" @pointerdown.stop @dblclick.stop>
    <button
      v-for="{ id, key } in TOOLS"
      :key="id"
      type="button"
      class="icon-button square"
      :aria-label="t.tools[id]"
      :title="`${t.tools[id]} (${key})`"
      :aria-pressed="tool === id"
      @click="tool = id"
    >
      <AppIcon v-if="id === 'pen'" name="rename" />
      <DraftIcon v-else :name="id" />
    </button>
    <i class="line"></i>
    <button
      v-for="(ink, index) in INKS"
      :key="ink"
      type="button"
      class="ink"
      :style="{ '--ink': ink }"
      :aria-label="t.colors[index]"
      :title="t.colors[index]"
      :aria-pressed="color === ink"
      :disabled="tool === 'laser'"
      @click="color = ink"
    ></button>
    <i class="line"></i>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.undo"
      :title="t.undo"
      :disabled="!undoable"
      @click="emit('undo')"
    >
      <AppIcon name="undo" />
    </button>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.clear"
      :title="t.clear"
      :disabled="empty"
      @click="emit('clear')"
    >
      <AppIcon name="trash" />
    </button>
    <template v-if="storable">
      <i class="line"></i>
      <button type="button" class="icon-button square" :aria-label="t.open" :title="t.open" @click="emit('open')">
        <AppIcon name="folder" />
      </button>
      <span v-if="name" class="name" :title="name">{{ name }}</span>
      <span v-if="savable || saved" class="word">{{ saved ? t.saved : t.unsaved }}</span>
      <button type="button" class="button small" :disabled="!savable" @click="emit('save')">{{ t.save }}</button>
    </template>
    <i class="line"></i>
    <button
      type="button"
      class="icon-button square"
      :aria-label="t.close"
      :title="`${t.close} (Esc)`"
      @click="emit('close')"
    >
      <AppIcon name="close" />
    </button>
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

.ink[aria-pressed='true']:not(:disabled) {
  border-color: var(--accent);
}

.ink:disabled {
  opacity: 0.35;
  cursor: default;
}

.name,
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

.word {
  padding-inline: 2px 4px;
  color: var(--muted);
}
</style>
