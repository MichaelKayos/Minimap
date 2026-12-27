<script setup lang="ts">
/**
 * Gerendertes Markdown, etwa einer Datei oder einer Nachricht. Das HTML kommt
 * maskiert aus `preview/markdown.ts`; der Inhalt ist nicht vertrauenswürdig.
 */
import DocumentReferences from './DocumentReferences.vue'
import ExternalImage from './ExternalImage.vue'
import CodeBlockTools from './CodeBlockTools.vue'
import { useDocumentBlocks } from '../../composables/use-document-blocks'
import TableTools from './TableTools.vue'
import WikiIssues from './WikiIssues.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import { useDocumentImages } from '../../composables/use-document-images'
import { useDocumentLinks } from '../../composables/use-document-links'
import { useMessages } from '../../composables/use-i18n'
import { useWikiLinks } from '../../composables/use-wiki-links'
import { patchMarkdown } from '../../preview/markdown-patch'
import type { DocumentImage } from '../../preview/document-image'
import { watch, computed, useTemplateRef, onBeforeUpdate, defineAsyncComponent, shallowRef, nextTick } from 'vue'
import { markdownFeatures, type MarkdownContext } from '../../preview/markdown-profile'
import { api } from '../../app/api'
import { visitFootnote } from '../../preview/footnote'
import { followLinkAction } from '../../preview/link'

defineOptions({ inheritAttrs: false })
const t = useMessages()
const props = defineProps<{
  html: string
  context: MarkdownContext
}>()
watch(
  () => props.html.includes('class="katex"'),
  (needed) => {
    if (needed) void import('katex/dist/katex.min.css')
  },
  { immediate: true }
)
const features = computed(() => markdownFeatures(props.context))

const { follow, menu, failed, close, openWiki, openLink } = useDocumentLinks(() => props.context)

const article = useTemplateRef<HTMLElement>('article')
// Vue setzt nur die erste Fassung. Im selben Dokument bleiben unveränderte Blöcke stehen.
const initial = props.html
let shown = initial
let path = props.context.path
// Eine Antwort im Chat wächst beim Streamen nur hinten (native-agent-sessions/55): Vue behält die gesetzte Fassung,
// der Zuwachs wird angehängt. So bleiben Knoten und Auswahl der fertigen Blöcke stehen.
const set = shallowRef(props.html)
let appended = props.html
watch(
  () => props.html,
  (html) => {
    const root = article.value
    if (props.context.profile === 'file' || html === appended) return
    if (root && props.context.profile === 'chat' && appended.endsWith('>') && html.startsWith(appended))
      root.insertAdjacentHTML('beforeend', html.slice(appended.length))
    else {
      if (root && appended !== set.value) root.innerHTML = html
      set.value = html
    }
    appended = html
  },
  { flush: 'pre' }
)
const markup = computed(() => (props.context.profile === 'file' ? initial : set.value))
onBeforeUpdate(() => {
  const root = article.value
  if (!root || props.context.profile !== 'file' || shown === props.html) return
  if (path === props.context.path) patchMarkdown(root, shown, props.html)
  else root.innerHTML = props.html
  path = props.context.path
  shown = props.html
})
const { images, remote } = useDocumentImages(article, props)
const ImageViewer = defineAsyncComponent(() => import('./ImageViewer.vue'))
const opened = shallowRef<DocumentImage>()
const gallery = computed(() =>
  [...images.value].sort((a, b) =>
    a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  )
)
function viewImage(event: Event) {
  const node = (event.target as Element).closest<HTMLElement>('.document-image')
  if (!node) return false
  const image = images.value.find((item) => item.element.parentElement === node)
  if (!image) return false
  event.preventDefault()
  event.stopPropagation()
  node.focus({ preventScroll: true })
  opened.value = image
  return true
}
function closeImage() {
  const target = opened.value?.element.parentElement
  opened.value = undefined
  void nextTick(() => target?.focus({ preventScroll: true }))
}
const DiagramTools = defineAsyncComponent(() => import('./DiagramTools.vue'))
const diagrams = useDocumentBlocks(article, props, 'diagram')
const codeBlocks = useDocumentBlocks(article, props, 'markdown-code')
const tables = useDocumentBlocks(article, props, 'markdown-table')
const {
  problems,
  selected,
  failed: createFailed,
  incomplete,
  resolveWiki,
  followWiki,
  choose,
  create
} = useWikiLinks(article, props, openWiki)

function keyboard(event: KeyboardEvent) {
  if (viewImage(event)) return
  const link = (event.target as Element).closest<HTMLElement>('a[title]:not([href])')
  if (link) {
    event.preventDefault()
    link.click()
  }
}

// Ein Link darf das Fenster nie wegführen (`preview/link.ts`).
function followLink(event: MouseEvent): void {
  if (event.type === 'click' && (viewImage(event) || visitFootnote(event))) return
  const link = (event.target as Element).closest('a')
  if (!link) return
  if (event.type === 'contextmenu') return follow(event, link, followWiki)
  const action = followLinkAction(link, event.type)
  if (!action.handled) return
  event.preventDefault()
  if (action.open) api.app.openExternal({ url: action.open })
  else follow(event, link, followWiki)
}
</script>

<template>
  <article
    ref="article"
    @keydown.enter="keyboard"
    @keydown.space="viewImage"
    v-bind="$attrs"
    class="markdown-view"
    :class="{ 'line-numbers': context.profile === 'chat' }"
    :data-profile="context.profile"
    :data-editable="features.editable"
    :data-local="features.local"
    @contextmenu="followLink"
    @click="followLink"
    @auxclick="followLink"
    v-html="markup"
  ></article>
  <ImageViewer v-if="opened" :images="gallery" :initial="opened" @close="closeImage" />
  <ExternalImage v-for="item in remote" :key="item.id" :item="item" />
  <DiagramTools v-for="diagram in diagrams" :key="diagram.id" :block="diagram.element" :path="context.path" />
  <CodeBlockTools v-for="block in codeBlocks" :key="block.id" :block="block.element" />
  <TableTools v-for="({ element }, index) in tables" :key="index" :block="element" />
  <WikiIssues
    :problems="problems"
    :selected="selected"
    :incomplete="incomplete"
    :create-failed="createFailed"
    :file="context.profile === 'file'"
    @choose="choose"
    @create="create"
  />
  <DocumentReferences
    v-if="article && context.profile === 'file' && context.path"
    :path="context.path"
    :html="html"
    :article="article"
    :resolve-wiki="resolveWiki"
    :open-wiki="openWiki"
    :open-link="openLink"
    :follow-wiki="followWiki"
  />
  <p v-if="failed" role="alert">{{ t.files.markdown.missingTarget }}</p>
  <Teleport v-if="menu" to="body"
    ><ContextMenu :items="menu.items" :label="menu.label" :x="menu.x" :y="menu.y" @close="close"
  /></Teleport>
</template>

<!-- Der externe Stil steht zuerst, damit auch Vites temporärer Deskriptor mit einem Stil ihn findet. -->
<style scoped src="./markdown-reader.css"></style>

<style scoped>
.markdown-view :deep(a[data-state]) {
  cursor: pointer;
}
.markdown-view :deep(a[data-state='unresolved']) {
  text-decoration: underline dashed;
  text-underline-offset: 3px;
}

.markdown-view {
  overflow-wrap: break-word;
  line-height: 1.6;
}

.markdown-view :deep(code) {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.markdown-view :deep(a) {
  color: var(--accent);
}

/* Ohne Ziel: Diesem Link folgt die App nicht. */
.markdown-view :deep(a:not([href])) {
  text-decoration: underline dotted;
}

.markdown-view :deep(h1),
.markdown-view :deep(h2) {
  padding-bottom: 4px;
  border-bottom: 1px solid var(--line);
}

.markdown-view :deep(pre) {
  padding: 10px 12px;
  overflow: auto;
  background: var(--inset) !important;
  border-radius: var(--radius-m);
}

/*
 * Die Nummern stehen im CSS, nicht im Text: Sie kommen nicht in die Zwischenablage.
 * Nur hervorgehobener Code ist in Zeilen geteilt (Lesesicht); Antworten im Chat nicht.
 */
.line-numbers :deep(pre:has(.line)) {
  padding-left: 0;
}

.line-numbers :deep(pre code) {
  counter-reset: line;
}

/* Steht beim waagerechten Scrollen still; der Schatten deckt den Abstand zum Code. */
.line-numbers :deep(pre .line::before) {
  position: sticky;
  left: 0;
  display: inline-block;
  width: calc(var(--digits, 1) * 1ch);
  margin-right: 12px;
  padding: 0 8px 0 12px;
  color: var(--hidden);
  text-align: right;
  background: var(--inset);
  border-right: 1px solid var(--line);
  box-shadow: 12px 0 0 var(--inset);
  counter-increment: line;
  content: counter(line);
}

.markdown-view :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: var(--hover);
  border-radius: var(--radius-s);
}

.markdown-view :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.markdown-view :deep(th),
.markdown-view :deep(td) {
  padding: 4px 10px;
  border: 1px solid var(--line);
  overflow-wrap: anywhere;
}

.markdown-view :deep(blockquote) {
  margin-left: 0;
  padding-left: 12px;
  color: var(--muted);
  border-left: 3px solid var(--line-strong);
}

/* Die Eigenschaften aus dem Kopf der Datei, nach dem Vorbild von Obsidian. */
.markdown-view :deep(.properties) {
  margin: 0 0 20px;
  padding-bottom: 12px;
  font-size: var(--text-m);
  line-height: 1.4;
  border-bottom: 1px solid var(--line);
}

.markdown-view :deep(.properties > summary) {
  display: flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin-bottom: 6px;
  color: var(--text);
  font-weight: 600;
  cursor: pointer;
  list-style: none;
  user-select: none;
}

.markdown-view :deep(.properties > summary::-webkit-details-marker) {
  display: none;
}

.markdown-view :deep(.properties > summary::before) {
  width: 0;
  height: 0;
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  border-left: 5px solid var(--hidden);
  transition: transform 0.1s;
  content: '';
}

.markdown-view :deep(.properties[open] > summary::before) {
  transform: rotate(90deg);
}

@media (prefers-reduced-motion: reduce) {
  .markdown-view :deep(.properties > summary::before) {
    transition: none;
  }
}

.markdown-view :deep(.property-list) {
  display: grid;
  grid-template-columns: minmax(90px, max-content) minmax(0, 1fr);
}

.markdown-view :deep(.property) {
  display: contents;
}

.markdown-view :deep(.property-key),
.markdown-view :deep(.property-value) {
  min-height: 28px;
  padding: 4px 6px;
  box-sizing: border-box;
}

/* Beim Zeigen hebt sich die ganze Zeile ab, wie ein Feld. */
.markdown-view :deep(.property-key) {
  padding-right: 12px;
  border-radius: var(--radius-s) 0 0 var(--radius-s);
}

.markdown-view :deep(.property-value) {
  border-radius: 0 var(--radius-s) var(--radius-s) 0;
}

.markdown-view :deep(.property:hover > *) {
  background: var(--hover);
}

.markdown-view :deep(.property-key) {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 22ch;
  color: var(--muted);
}

.markdown-view :deep(.property-key span) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.markdown-view :deep(.property-key svg) {
  opacity: 0.8;
}

.markdown-view :deep(.property-value) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  color: var(--text);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.markdown-view :deep(.property-pill) {
  padding: 1px 8px;
  background: var(--hover);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  white-space: normal;
}

.markdown-view :deep(.property-pill.tag) {
  color: var(--blue);
  background: var(--selected);
  border-color: transparent;
}

.markdown-view :deep(.property-pill.tag::before) {
  opacity: 0.6;
  content: '#';
}

.markdown-view :deep(.property-empty) {
  color: var(--hidden);
  font-style: italic;
}

.markdown-view :deep(.property-value input[type='checkbox']) {
  margin: 0;
}

/* Aufgaben und Wahrheitswerte sind hier nur Anzeige: nicht blass wie gesperrte Felder (styles/fields.css). */
.markdown-view :deep(input[type='checkbox']:disabled) {
  opacity: 1;
}

.markdown-view :deep(.document-image[role='button']) {
  display: inline-block;
  max-width: 100%;
  cursor: zoom-in;
  outline-offset: 3px;
  border-radius: var(--radius-s);
}
.markdown-view :deep(.document-image img) {
  display: inline-block;
  max-width: 100%;
  height: auto;
  vertical-align: middle;
  border-radius: var(--radius-s);
}
.markdown-view :deep(.image-note) {
  padding: 1px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-s);
}
</style>
