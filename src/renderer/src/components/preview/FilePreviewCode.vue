<script setup lang="ts">
/**
 * Text einer Datei mit Zeilennummern, eingefärbt, sobald das HTML da ist. Ist er bearbeitbar, liegt
 * ein durchsichtiges Textfeld genau über der Darstellung. Die Wurzel ist `.numbered` der Vorschau.
 */
import { computed, useTemplateRef } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { useMessages } from '../../composables/use-i18n'
import { cursorAt, type FileCursor } from '../../preview/file-cursor'
import { lineNumbers } from '../../preview/file-view'
import { editorLines, lineDigits, longestLine } from '../../preview/line-count'
import {
  CODE_LINE_HEIGHT,
  CODE_PADDING_LEFT,
  CODE_PADDING_TOP,
  caretLeft,
  lineTop,
  placementOf,
  type CaretSpot,
  type LineTarget
} from '../../preview/line-target'

const props = defineProps<{
  text: string | undefined
  /** Eingefärbt und maskiert, siehe `preview/highlight.ts`. */
  html: string | undefined
  editable: boolean
  /** Die Zeile, die ein Agent gerade markiert (agenten-zugriff/10). */
  marked?: number | undefined
}>()
const emit = defineEmits<{ input: [text: string]; cursor: [cursor: FileCursor] }>()

const t = useMessages()
const area = useTemplateRef<HTMLTextAreaElement>('area')
/** Die Darstellung ohne Editor, ohne die Zeilennummern. */
const shown = useTemplateRef<HTMLElement>('shown')

/** Die Position im Text von `root` bis zur Stelle `offset` in `node`. */
function offsetIn(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange()
  range.setStart(root, 0)
  range.setEnd(node, offset)
  return range.toString().length
}

/** Zeile und Auswahl im Textfeld; `head` ist das Ende, an dem die Schreibmarke steht. */
function fieldCursor(field: HTMLTextAreaElement): FileCursor {
  const { selectionStart: start, selectionEnd: end } = field
  const backward = field.selectionDirection === 'backward'
  return backward ? cursorAt(field.value, end, start) : cursorAt(field.value, start, end)
}

/** Zeile und Auswahl im dargestellten Text; liegt die Auswahl nicht ganz darin, `undefined`. */
function shownCursor(root: HTMLElement): FileCursor | undefined {
  const selection = document.getSelection()
  const anchorNode = selection?.anchorNode
  const focusNode = selection?.focusNode
  if (!selection || !anchorNode || !focusNode) return undefined
  if (!root.contains(anchorNode) || !root.contains(focusNode)) return undefined
  const anchor = offsetIn(root, anchorNode, selection.anchorOffset)
  return cursorAt(root.textContent ?? '', anchor, offsetIn(root, focusNode, selection.focusOffset))
}

/**
 * Meldet Zeile und Auswahl (agenten-zugriff/05): im Editor aus dem Textfeld, sonst aus der Auswahl
 * im dargestellten Text. Eine Auswahl anderswo, etwa im Composer, lässt die letzte Stelle stehen.
 */
function selectionChanged(): void {
  const field = area.value
  const focused = field && document.activeElement === field
  const cursor = focused ? fieldCursor(field) : shown.value && shownCursor(shown.value)
  if (cursor) emit('cursor', cursor)
}
useDomEvent('document', 'selectionchange', selectionChanged)

/** Wie breit ein Zeichen im Textfeld ist, gemessen an einer Probe in dessen Schrift. */
function charWidth(field: HTMLTextAreaElement): number {
  const probe = document.createElement('span')
  probe.textContent = '0'.repeat(100)
  probe.className = 'text-probe'
  probe.style.font = getComputedStyle(field).font
  field.parentElement?.append(probe)
  const width = probe.getBoundingClientRect().width / 100
  probe.remove()
  return width
}

/**
 * Setzt die Schreibmarke an den Anfang der Zeile oder an die Spalte (terminal/60)
 * und gibt zurück, wo sie im Textfeld steht: oben die Zeile, links die Spalte
 * (ohne Spalte `undefined`). Ohne Editor `undefined`.
 */
function place(target: LineTarget): CaretSpot | undefined {
  const field = area.value
  if (!field) return undefined
  const { offset, line, column } = placementOf(field.value, target)
  if (!target.background) field.focus({ preventScroll: true })
  const end =
    target.endLine === undefined
      ? offset
      : placementOf(field.value, { line: target.endLine, column: Number.MAX_SAFE_INTEGER }).offset
  field.setSelectionRange(offset, end)
  const left = target.column === undefined ? undefined : caretLeft(column, charWidth(field))
  return { top: lineTop(line), left }
}

/** Das Textfeld, damit die Vorschau beim Nachladen die Schreibmarke halten kann, und der Sprung zur Zeile. */
defineExpose({ area, place })

/** Maße, mit denen auch `line-target.ts` rechnet. */
const metrics = {
  '--code-line': `${CODE_LINE_HEIGHT}px`,
  '--code-top': `${CODE_PADDING_TOP}px`,
  '--code-left': `${CODE_PADDING_LEFT}px`
}

/** Die Zeilennummern als ein Text, eine je Zeile. */
const numbers = computed(() => lineNumbers(props.text))
/** So breit wie die längste Nummer, gleich ob die Farben schon da sind. */
const digits = computed(() => lineDigits(props.text ?? ''))
/** Der Editor liegt über der Darstellung und ist so groß wie sie. */
const editorSize = computed(() => ({
  '--lines': editorLines(props.text ?? ''),
  '--cols': longestLine(props.text ?? '')
}))
/** Wo die markierte Zeile steht; eine Zeile hinter dem Ende gibt es nicht. */
const markedTop = computed(() =>
  props.marked !== undefined && props.marked <= editorLines(props.text ?? '') ? `${lineTop(props.marked)}px` : undefined
)
</script>

<template>
  <div class="numbered" :style="{ ...metrics, '--digits': digits }">
    <pre class="gutter" aria-hidden="true">{{ numbers }}</pre>
    <div v-if="markedTop" class="marked-line" :style="{ top: markedTop }" data-agent-mark></div>
    <!--
      Der Editor ist ein durchsichtiges Textfeld über der eingefärbten
      Darstellung und deckt sie genau. Das HTML ist maskiert, siehe
      `preview/highlight.ts`.
    -->
    <div v-if="editable" class="code editor" :style="editorSize">
      <div v-if="html !== undefined" class="layer" v-html="html"></div>
      <pre v-else class="layer plain">{{ text }}</pre>
      <textarea
        ref="area"
        class="input"
        :aria-label="t.files.editing.textArea"
        spellcheck="false"
        autocomplete="off"
        autocapitalize="off"
        wrap="off"
        :value="text"
        @input="emit('input', ($event.target as HTMLTextAreaElement).value)"
      ></textarea>
    </div>
    <div v-else-if="html !== undefined" ref="shown" class="code" v-html="html"></div>
    <pre v-else ref="shown" class="code">{{ text }}</pre>
  </div>
</template>

<style scoped>
/* Nummern und Code nebeneinander, Zeile für Zeile auf gleicher Höhe. */
.numbered {
  position: relative;
  display: flex;
  width: max-content;
  min-width: 100%;
  min-height: 100%;
  background: var(--base);
}

/* Über dem Text, damit der Grund des Codes sie nicht deckt; Klicks gehen hindurch. */
.marked-line {
  position: absolute;
  z-index: 2;
  right: 0;
  left: 0;
  height: var(--code-line);
  pointer-events: none;
}

.gutter,
.code,
.code :deep(pre) {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: var(--code-line);
}

.code :deep(code) {
  font: inherit;
}

/* Bleibt beim waagerechten Scrollen stehen und kommt nicht mit in die Zwischenablage. */
.gutter {
  position: sticky;
  left: 0;
  z-index: 1;
  flex-shrink: 0;
  width: calc(var(--digits) * 1ch + 28px);
  box-sizing: border-box;
  margin: 0;
  padding: var(--code-top) 12px var(--code-top) 16px;
  color: var(--hidden);
  text-align: right;
  background: var(--base);
  user-select: none;
}

.code {
  flex: 1;
}

pre.code,
.layer.plain,
.code :deep(pre) {
  min-height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: var(--code-top) var(--code-left);
  background: var(--base) !important;
  tab-size: 4;
}

/* Die Darstellung gibt die Größe vor, das Textfeld liegt genau darüber. */
.editor {
  position: relative;
  min-width: calc(var(--cols) * 1ch + 2 * var(--code-left));
  min-height: calc(var(--lines) * var(--code-line) + 2 * var(--code-top));
}

/* Kopiert wird der Text des Textfelds, nicht zusätzlich der der Darstellung. */
.layer {
  user-select: none;
}

.input {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: var(--code-top) var(--code-left);
  overflow: hidden;
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: var(--code-line);
  color: transparent;
  white-space: pre;
  tab-size: 4;
  resize: none;
  background: transparent;
  border: 0;
  outline: none;
  caret-color: var(--text);
}

.input::selection {
  color: transparent;
  background: color-mix(in srgb, var(--accent) 35%, transparent);
}
</style>
