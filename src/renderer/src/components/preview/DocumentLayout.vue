<script setup lang="ts">
import { linkOverview } from '../../composables/use-wiki-links'
import { provide, defineAsyncComponent, computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useDocumentReviews } from '../../composables/use-document-reviews'
import { useDocumentRail } from '../../composables/use-document-rail'
import ReviewAnchors from './ReviewAnchors.vue'
import { useDocumentSections, type SectionDocument } from '../../composables/use-document-sections'
import DocumentFind from './DocumentFind.vue'
import type { DocumentSelection } from '../../preview/document-selection'
import ReviewActions from './ReviewActions.vue'
import SectionActions from './SectionActions.vue'
import { observeDocumentSize } from '../../preview/document-size'
import { useReadingPositionsStore } from '../../stores/reading-positions'
import { useViewHistoryStore } from '../../stores/view-history'
import { useChangeMarks, type ExternalChange } from '../../composables/use-markdown-changes'
import { useMessages } from '../../composables/use-i18n'
import { outlineOf, sectionAt, type OutlineEntry } from '../../preview/document-outline'
import AppIcon from '../ui/AppIcon.vue'
import DocumentRail from './DocumentRail.vue'

const props = defineProps<
  SectionDocument & {
    active: boolean
    body: HTMLElement | null
    html: string | undefined
    change: ExternalChange | undefined
  }
>()
const emit = defineEmits<{ source: [target: number | DocumentSelection]; acknowledge: [] }>()
const ReviewQuestion = defineAsyncComponent(() => import('./ReviewQuestion.vue'))
const question = shallowRef<{ selection: DocumentSelection; path: string; source: string }>()
function ask(selection: DocumentSelection) {
  if (props.source !== undefined) question.value = { selection, path: props.path, source: props.source }
}
const t = useMessages()
const reviews = useDocumentReviews(props)
const reviewActions = useTemplateRef('reviewActions')
const linkIssues = shallowRef<{ count: number; show(): void }>()
provide(linkOverview, linkIssues)
const openCount = computed(() => reviews.notes.value.filter((item) => item.note.status === 'open').length)
const history = useViewHistoryStore()
const positions = useReadingPositionsStore()
const layout = useTemplateRef('layout')
const entries = shallowRef<OutlineEntry[]>([])
const { sections, folded, visible, toggle: toggleSection, foldTo, reveal } = useDocumentSections(props, entries)
const { count, next } = useChangeMarks(props, reveal)
const indexes = computed(() => new Map(entries.value.map((entry, index) => [entry, index])))
const current = ref(0)
const progress = ref(0)
const available = computed(() => entries.value.length > 0)
const { review, wide, overlay, railOpen, expanded, reviewOpen, measured, ...rail } = useDocumentRail({
  reading: () => props.html !== undefined,
  available: () => available.value
})
/** Misst vorher neu: Nach einem Größenwechsel kann die Taste vor dem nächsten ResizeObserver-Bild eintreffen. */
function toggle(showReviews = false): void {
  measure()
  rail.toggle(showReviews)
}
const trail = computed(() => {
  const item = entries.value[current.value]
  return item ? [...item.parents.map((parent) => entries.value[parent]!), item] : []
})

async function jumpReview(id: string) {
  overlay.value = false
  await nextTick()
  await reviewActions.value?.jump(id)
}
defineExpose({ available, expanded, toggle, reveal, jumpReview: (id: string) => reviewActions.value?.jump(id) })

function readPosition(): void {
  const view = props.body
  if (!view) return
  const distance = view.scrollHeight - view.clientHeight
  const bottom = distance > 0 && view.scrollTop >= distance - 1
  progress.value = distance > 0 ? Math.round((view.scrollTop * 100) / distance) : 0
  const shown = visible.value
  const index = bottom ? shown.length - 1 : sectionAt(shown, view.getBoundingClientRect().top + 24)
  current.value = indexes.value.get(shown[index]!) ?? 0
}

function measure(): void {
  const view = props.body
  if (!view || !layout.value || !view.clientHeight) return
  measured(layout.value.clientWidth >= 900, entries.value.length >= 3 && view.scrollHeight >= view.clientHeight * 2)
  readPosition()
}

watch(
  () => [props.body, props.html] as const,
  ([body, html], _old, cleanup) => {
    const article = html && body?.querySelector('article[data-profile="file"]')
    entries.value = article ? outlineOf(article) : []
    if (!body || !article || !layout.value) {
      overlay.value = false
      return
    }
    measure()
    const stop = observeDocumentSize(measure, layout.value, article, body)
    body.addEventListener('scroll', readPosition, { passive: true })
    cleanup(() => {
      stop()
      body.removeEventListener('scroll', readPosition)
    })
  },
  { flush: 'post' }
)

watch(
  [() => props.body, () => props.html !== undefined],
  ([body, reading], _old, cleanup) => {
    if (body && reading) cleanup(positions.attach(props.path, body))
  },
  { flush: 'post' }
)

async function jump(entry?: OutlineEntry): Promise<void> {
  overlay.value = false
  if (entry || props.body?.scrollTop) history.jump()
  if (entry) reveal(entry.element)
  await nextTick()
  const view = props.body
  if (!view) return
  const top = entry ? view.scrollTop + entry.element.getBoundingClientRect().top - view.getBoundingClientRect().top : 0
  view.scrollTop = Math.max(0, top)
  view.focus({ preventScroll: true })
  readPosition()
}
</script>

<template>
  <div v-if="html !== undefined" class="reading-position">
    <nav class="section-path" :aria-label="t.files.outline.path">
      <button
        v-for="entry in trail"
        :key="entry.id"
        class="button quiet small"
        type="button"
        :title="entry.title"
        @click="jump(entry)"
      >
        {{ entry.title }}
      </button>
    </nav>
    <div v-if="count" class="change-tools">
      <button
        type="button"
        class="button quiet next-change small"
        :title="t.files.outline.nextChange"
        @click="
          history.jump();
          next()
        "
      >
        {{ t.files.outline.changed(count) }}
      </button>
      <button
        type="button"
        class="button quiet dismiss-changes small"
        :aria-label="t.files.outline.dismiss"
        :title="t.files.outline.dismiss"
        @click="emit('acknowledge')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <button
      v-if="linkIssues"
      class="button quiet link-issues small"
      type="button"
      :title="t.files.markdown.issues"
      @click="linkIssues.show()"
    >
      {{ t.files.markdown.issues }} ({{ linkIssues.count }})
    </button>
    <ReviewAnchors :reviews="reviews" />
    <button class="button quiet review-toggle small" type="button" :aria-expanded="reviewOpen" @click="toggle(true)">
      {{ t.reviewNotes.panel.open(openCount) }}
    </button>
    <progress :value="progress" max="100" :aria-label="t.files.outline.progress" />
    <button type="button" class="button quiet document-start small" @click="jump()">{{ t.files.outline.top }}</button>
  </div>
  <div ref="layout" :class="html !== undefined ? 'reading-layout' : 'plain-layout'">
    <slot />
    <ReviewQuestion
      v-if="question && question.path === path"
      :stale="question.source !== source"
      v-bind="question"
      @close="question = undefined"
    />
    <ReviewActions
      @ask="ask"
      ref="reviewActions"
      v-if="html !== undefined"
      :reviews="reviews"
      :doc="props"
      @reveal="reveal"
      @source="emit('source', $event)"
    />
    <DocumentFind
      v-if="html !== undefined"
      :active="active"
      :body="body"
      :entries="entries"
      :html="html"
      @reveal="reveal"
    />
    <SectionActions
      @ask="ask"
      v-if="sections.length && source !== undefined"
      :sections="sections"
      :folded="folded"
      :path="path"
      :source="source"
      @fold="toggleSection"
      @level="foldTo"
      @source="emit('source', $event)"
    />
    <DocumentRail
      v-if="railOpen"
      v-model:review="review"
      :wide="wide"
      :entries="entries"
      :current="current"
      :reviews="reviews"
      @jump="jump"
      @jump-review="jumpReview"
      @close="rail.closeRail"
    />
  </div>
</template>

<style scoped>
.reading-layout :deep([data-section-hidden]) {
  display: none !important;
}
.reading-layout :deep(:is(h1, h2, h3, h4, h5, h6)[data-source-block]) {
  position: relative;
}
.plain-layout {
  display: contents;
}
.reading-layout {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}
.reading-layout :slotted(.body) {
  min-width: 0;
}
.reading-position .review-toggle {
  flex: none;
}
.review-toggle[aria-expanded='true'] {
  color: var(--accent);
  background: var(--selected);
}
.reading-position,
.section-path {
  display: flex;
  align-items: center;
  min-width: 0;
}
.reading-position {
  gap: 8px;
  padding: 2px 12px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
}
.section-path {
  flex: 1;
  overflow-x: auto;
  padding: 3px;
}
.reading-position button {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}
.section-path button {
  min-width: 48px;
  max-width: 250px;
}
.section-path button + button::before {
  content: '›';
  margin-inline-end: 8px;
  color: var(--muted);
}
progress {
  flex: none;
  width: clamp(32px, 8cqw, 100px);
}
.document-start {
  flex: none;
}
.reading-layout :deep([data-external-change]) {
  outline: 2px solid var(--reader-link, var(--accent));
  outline-offset: 3px;
}
.change-tools {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.change-tools .next-change {
  color: var(--accent);
}
@container (width < 500px) {
  .reading-position {
    flex-wrap: wrap;
  }
  .change-tools {
    flex-basis: 100%;
    order: 1;
  }
}
</style>
