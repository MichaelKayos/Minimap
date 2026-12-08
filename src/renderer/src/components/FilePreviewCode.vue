<script setup lang="ts">
/**
 * Text einer Datei mit Zeilennummern, eingefärbt, sobald das HTML da ist. Ist er bearbeitbar, liegt
 * ein durchsichtiges Textfeld genau über der Darstellung. Die Wurzel ist `.numbered` der Vorschau.
 */
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../i18n'
import { editorLines, lineCount, lineDigits, longestLine } from '../preview/line-count'

const props = defineProps<{
  text: string | undefined
  /** Eingefärbt und maskiert, siehe `preview/highlight.ts`. */
  html: string | undefined
  editable: boolean
}>()
const emit = defineEmits<{ input: [text: string] }>()

const t = useMessages()
const area = useTemplateRef<HTMLTextAreaElement>('area')
/** Das Textfeld, damit die Vorschau beim Nachladen die Schreibmarke halten kann. */
defineExpose({ area })

/** Die Zeilennummern als ein Text, eine je Zeile. */
const numbers = computed(() => {
  if (props.text === undefined) return ''
  const count = lineCount(props.text)
  return Array.from({ length: count }, (_, index) => index + 1).join('\n')
})
/** So breit wie die längste Nummer, gleich ob die Farben schon da sind. */
const digits = computed(() => lineDigits(props.text ?? ''))
/** Der Editor liegt über der Darstellung und ist so groß wie sie. */
const editorSize = computed(() => ({
  '--lines': editorLines(props.text ?? ''),
  '--cols': longestLine(props.text ?? '')
}))
</script>

<template>
  <div class="numbered" :style="{ '--digits': digits }">
    <pre class="gutter" aria-hidden="true">{{ numbers }}</pre>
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
    <div v-else-if="html !== undefined" class="code" v-html="html"></div>
    <pre v-else class="code">{{ text }}</pre>
  </div>
</template>

<style scoped>
.gutter,
.code,
.code :deep(pre) {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 22px;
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
  padding: 12px 12px 12px 16px;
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
  padding: 12px 16px;
  background: var(--base) !important;
  tab-size: 4;
}

/* Die Darstellung gibt die Größe vor, das Textfeld liegt genau darüber. */
.editor {
  position: relative;
  min-width: calc(var(--cols) * 1ch + 32px);
  min-height: calc(var(--lines) * 22px + 24px);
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
  padding: 12px 16px;
  overflow: hidden;
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 22px;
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
