<script setup lang="ts">
/**
 * Der Inhalt der Vorschau außer einer Canvas: lädt, „Keine Vorschau“, Bild, Markdown oder Text mit
 * Zeilennummern. Die Wurzel liegt direkt in `.body` der Vorschau.
 */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { PREVIEW_IMAGE_BYTES, type FilePreview } from '../../../../shared/explorer'
import { useMessages } from '../../composables/use-i18n'
import { canOpenExternally, isImageShown, nothingOf } from '../../preview/file-view'
import { markdownFeatures, type MarkdownContext } from '../../preview/markdown-profile'
import type { MarkdownBlock } from '../../preview/markdown-blocks'
import type { TaskChange } from '../../preview/document-tasks'
import type { LineTarget } from '../../preview/line-target'
import FilePreviewText from './FilePreviewText.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import LargeMarkdown from './LargeMarkdown.vue'

const props = defineProps<{
  preview: FilePreview | undefined
  /** Der Name der Datei, als Alternativtext eines Bildes. */
  label: string
  text: string | undefined
  /** Markdown wird dargestellt, nicht als Quelltext gezeigt. */
  asMarkdown: boolean
  blocks?: MarkdownBlock[] | undefined
  markdownSource?: boolean
  context: MarkdownContext
  /** Das HTML der Darstellung oder der eingefärbte Code. */
  html: string | undefined
  /** Die Darstellung steht noch aus. */
  pending: boolean
  /** Eine HTML-Datei ist zu groß für die gerenderte Ansicht: „Keine Vorschau“ mit Grund. */
  htmlTooLarge?: boolean
  /** Die Datei wird gerade im Standardprogramm geöffnet. */
  opening?: boolean
  /** Ohne „Im Standardprogramm öffnen“: etwa Programmcode eines Worktrees, den das System nie öffnet (worktree-management/16). */
  readOnly?: boolean
}>()
const emit = defineEmits<{ open: []; input: [text: string] }>()

const t = useMessages()
const editable = computed(() => markdownFeatures(props.context).editable)
const source = useTemplateRef('source')
const large = useTemplateRef('large')
defineExpose({
  jumpPage: (target: LineTarget) => large.value?.jump(target),
  changeTask: (change: TaskChange) => source.value?.changeTask(change),
  area: computed(() => source.value?.area ?? null),
  splitReader: computed(() => source.value?.splitReader ?? null),
  place: (target: LineTarget) => source.value?.place(target),
  cursor: () => source.value?.cursor()
})

const imageUrl = computed(() => (props.preview?.kind === 'image' ? props.preview.url : undefined))
const imageBroken = ref(false)
watch(imageUrl, () => {
  imageBroken.value = false
})

/** „Keine Vorschau“ und warum, falls es etwas zu sagen gibt. */
const nothing = computed(() =>
  nothingOf({
    preview: props.preview,
    editable: editable.value,
    imageBroken: imageBroken.value,
    imageLimit: PREVIEW_IMAGE_BYTES,
    htmlTooLarge: props.htmlTooLarge,
    texts: t.value.files.preview
  })
)
const canOpen = computed(() => !props.readOnly && canOpenExternally(props.preview))
const openLabel = computed(() => (props.opening ? t.value.files.preview.opening : t.value.files.preview.openExternally))
const isImage = computed(() => isImageShown(props.preview, editable.value))
</script>

<template>
  <LoadingNotice v-if="!preview" class="notice" :label="t.files.preview.reading" />
  <div v-else-if="nothing" class="nothing">
    <h2>{{ t.files.preview.nothing }}</h2>
    <p v-if="nothing.reason" class="notice">{{ nothing.reason }}</p>
    <button
      v-if="canOpen"
      type="button"
      class="button"
      :disabled="opening"
      :aria-busy="opening || undefined"
      @click="emit('open')"
    >
      {{ openLabel }}
    </button>
  </div>
  <div v-else-if="isImage" class="image">
    <img v-if="imageUrl" :src="imageUrl" :alt="label" draggable="false" @error="imageBroken = true" />
  </div>
  <LargeMarkdown
    ref="large"
    v-else-if="preview.kind === 'text' && preview.markdownMode"
    :key="preview.hash"
    :text="preview.text"
    :mode="preview.markdownMode"
    :context="context"
    :truncated="preview.truncated"
  />
  <FilePreviewText
    v-else
    ref="source"
    :context="context"
    :editable="editable && !readOnly"
    :text="text"
    :html="html"
    :pending="pending"
    :markdown-source="!!markdownSource"
    :blocks="blocks"
    :as-markdown="asMarkdown"
    @input="emit('input', $event)"
  />
</template>

<style scoped>
/* „Keine Vorschau“: in jeder Vorschau gleich (Datei, Worktree-Kopie eines Tickets). */
.nothing {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 28px 22px;
}

@container (max-width: 280px) {
  .nothing {
    padding-inline: 8px;
    overflow-wrap: anywhere;
  }
}

.notice {
  margin: 0;
  color: var(--muted);
}

.nothing h2,
.nothing p {
  margin: 0;
}

.nothing h2 {
  font-size: var(--text-l);
  font-weight: 670;
}

.nothing .button {
  white-space: normal;
}

.image {
  padding: 16px;
}

/* Kariert, damit man auch dunkle Bilder ohne Hintergrund sieht. */
.image img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
  background: repeating-conic-gradient(var(--checker-light) 0 25%, var(--checker-dark) 0 50%) 0 0 / 16px 16px;
}
</style>
