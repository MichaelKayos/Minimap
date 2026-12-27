<script setup lang="ts">
/**
 * Die kleine Leiste zum Anlegen von Knoten: Text, Datei, Link, Gruppe. Der Link fragt seine Adresse hier ab.
 * Im Whiteboard (`vertical`, whiteboard-canvas/07, Spec Entscheidung 7) steht sie links senkrecht als
 * Symbolleiste mit Auswahl, Rückgängig und Wiederholen.
 */
import { computed, nextTick, ref } from 'vue'
import { parseLinkUrl } from '../../canvas/interaction'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  disabled: boolean
  vertical?: boolean
  /** Im Whiteboard: Zeichenmodus an (whiteboard-canvas/03); `drawDisabled`: Zeichnen gesperrt. */
  drawing?: boolean
  drawDisabled?: boolean
  /** Im Whiteboard: ob es einen Schritt zum Zurücknehmen oder Wiederholen gibt. */
  canUndo?: boolean
  canRedo?: boolean
}>()
const emit = defineEmits<{
  text: []
  file: []
  link: [url: string]
  group: []
  undo: []
  redo: []
  select: []
  sticky: []
  draw: []
}>()

const t = useMessages()
const texts = computed(() => t.value.canvas.edit)
/** Die Knöpfe zum Anlegen; der Link öffnet sein Feld. */
const tools = computed(
  () =>
    [
      { id: 'text', icon: 'text', label: texts.value.addText, title: texts.value.addTextTitle },
      { id: 'file', icon: 'file', label: texts.value.addFile, title: texts.value.addFileTitle },
      { id: 'link', icon: 'link', label: texts.value.addLink, title: texts.value.addLinkTitle },
      { id: 'group', icon: 'group', label: texts.value.addGroup, title: texts.value.addGroupTitle }
    ] as const
)

function run(id: (typeof tools.value)[number]['id']): void {
  if (id === 'link') {
    if (linkOpen.value) closeLink()
    else void openLink()
  } else if (id === 'text') emit('text')
  else if (id === 'file') emit('file')
  else emit('group')
}
const label = (tool: (typeof tools.value)[number]): string => (props.vertical ? tool.label : '')
const linkOpen = ref(false)
const address = ref('')
const invalid = ref(false)
const field = ref<HTMLInputElement>()

async function openLink(): Promise<void> {
  linkOpen.value = true
  invalid.value = false
  await nextTick()
  field.value?.focus()
}

function closeLink(): void {
  linkOpen.value = false
  address.value = ''
  invalid.value = false
}

function confirmLink(): void {
  const url = parseLinkUrl(address.value)
  if (!url) {
    invalid.value = true
    return
  }
  emit('link', url)
  closeLink()
}
</script>

<template>
  <div
    class="toolbar"
    :class="{ vertical }"
    role="toolbar"
    :aria-label="vertical ? t.whiteboardEditor.tools : texts.toolbar"
    :aria-orientation="vertical ? 'vertical' : undefined"
  >
    <button
      v-if="vertical"
      type="button"
      class="button quiet tool"
      :aria-pressed="!drawing"
      :aria-label="t.whiteboardEditor.select"
      :title="t.whiteboardEditor.select"
      @click="emit('select')"
    >
      <AppIcon name="pointer" />
    </button>
    <button
      v-for="tool in tools"
      :key="tool.id"
      type="button"
      class="button"
      :class="{ quiet: vertical, tool: vertical }"
      :disabled="disabled"
      :aria-expanded="tool.id === 'link' ? linkOpen : undefined"
      :aria-label="label(tool) || undefined"
      :title="tool.title"
      @click="run(tool.id)"
    >
      <AppIcon v-if="vertical" :name="tool.icon" />
      <template v-else>{{ tool.label }}</template>
    </button>
    <template v-if="vertical">
      <button
        type="button"
        class="button quiet tool"
        :disabled="disabled"
        :aria-label="t.whiteboardInk.sticky"
        :title="t.whiteboardInk.stickyTitle"
        @click="emit('sticky')"
      >
        <AppIcon name="sticky" />
      </button>
      <hr />
      <button
        type="button"
        class="button quiet tool"
        :disabled="disabled || drawDisabled"
        :aria-pressed="!!drawing"
        :aria-label="t.whiteboardInk.draw"
        :title="t.whiteboardInk.drawTitle"
        @click="emit('draw')"
      >
        <AppIcon name="rename" />
      </button>
      <hr />
      <button
        type="button"
        class="button quiet tool"
        :disabled="!canUndo"
        :aria-label="t.whiteboardEditor.undo"
        :title="t.whiteboardEditor.undo"
        @click="emit('undo')"
      >
        <AppIcon name="undo" />
      </button>
      <button
        type="button"
        class="button quiet tool"
        :disabled="!canRedo"
        :aria-label="t.whiteboardEditor.redo"
        :title="t.whiteboardEditor.redo"
        @click="emit('redo')"
      >
        <AppIcon name="redo" />
      </button>
    </template>
    <form v-if="linkOpen && !disabled" class="link" @submit.prevent="confirmLink">
      <input
        ref="field"
        v-model="address"
        type="text"
        inputmode="url"
        autocomplete="off"
        spellcheck="false"
        :aria-label="texts.linkField"
        :aria-invalid="invalid"
        :placeholder="texts.linkPlaceholder"
        @input="invalid = false"
        @keydown.esc.prevent="closeLink"
      />
      <button type="submit" class="button">{{ texts.linkConfirm }}</button>
      <button type="button" class="button" @click="closeLink">{{ texts.linkCancel }}</button>
      <p v-if="invalid" class="invalid" role="alert">{{ texts.linkInvalid }}</p>
    </form>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.toolbar .button {
  min-height: 28px;
  padding: 3px 9px;
  font-size: var(--text-s);
}

/* Im Whiteboard: links senkrecht, nur Symbole; das Linkfeld klappt rechts daneben auf. */
.toolbar.vertical {
  position: relative;
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 2px;
}

.toolbar.vertical .tool {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  min-height: 34px;
  padding: 0;
  color: var(--muted);
}

.toolbar.vertical .tool:hover:not(:disabled),
.toolbar.vertical .tool[aria-pressed='true'] {
  color: var(--text);
}

.toolbar.vertical .tool[aria-pressed='true'] {
  background: var(--selected);
}

.toolbar.vertical .tool .ui-icon {
  width: 18px;
  height: 18px;
}

.toolbar.vertical hr {
  width: 100%;
  margin: 2px 0;
  border: 0;
  border-top: 1px solid var(--line);
}

.toolbar.vertical .link {
  position: absolute;
  top: 0;
  left: calc(100% + 6px);
  width: max-content;
  max-width: 320px;
  padding: 4px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.link {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.link input {
  width: 220px;
  min-height: 28px;
  box-sizing: border-box;
  padding: 3px 8px;
  color: var(--text);
  font: inherit;
  font-size: var(--text-s);
  background: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.link input[aria-invalid='true'] {
  border-color: var(--amber);
}

.invalid {
  flex-basis: 100%;
  margin: 0;
  color: var(--amber);
  font-size: var(--text-s);
}
</style>
