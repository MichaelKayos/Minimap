<script setup lang="ts">
/**
 * Der Inhalt der Vorschau außer einer Canvas: lädt, „Keine Vorschau“, Bild, Markdown oder Text mit
 * Zeilennummern. Die Wurzel liegt direkt in `.body` der Vorschau.
 */
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { PREVIEW_IMAGE_BYTES, type FilePreview } from '../../../shared/explorer'
import { useMessages } from '../i18n'
import FilePreviewCode from './FilePreviewCode.vue'
import LoadingNotice from './LoadingNotice.vue'
import MarkdownView from './MarkdownView.vue'

const props = defineProps<{
  preview: FilePreview | undefined
  /** Der Text ist der Editor; dann zeigt die Vorschau ihn auch, wenn die Datei kein Text mehr ist. */
  editable: boolean
  /** Der Name der Datei, als Alternativtext eines Bildes. */
  label: string
  text: string | undefined
  /** Markdown wird dargestellt, nicht als Quelltext gezeigt. */
  asMarkdown: boolean
  /** Das HTML der Darstellung oder der eingefärbte Code. */
  html: string | undefined
  /** Die Darstellung steht noch aus. */
  pending: boolean
}>()
const emit = defineEmits<{ open: []; input: [text: string] }>()

const t = useMessages()
const code = useTemplateRef('code')
/** Das Textfeld des Editors, damit die Vorschau beim Nachladen die Schreibmarke halten kann. */
defineExpose({ area: computed(() => code.value?.area ?? null) })

/** Das Bild als Adresse für `<img>`. Darin läuft auch in einem SVG kein Skript. */
const imageUrl = ref<string>()
const imageBroken = ref(false)
function dropImage(): void {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = undefined
  imageBroken.value = false
}
watch(
  () => props.preview,
  (current) => {
    dropImage()
    if (current?.kind !== 'image') return
    const blob = new Blob([current.data as Uint8Array<ArrayBuffer>], {
      type: current.mimeType
    })
    imageUrl.value = URL.createObjectURL(blob)
  },
  { immediate: true }
)
onBeforeUnmount(dropImage)

const megabytes = (bytes: number): string => `${bytes / (1024 * 1024)} MB`

/** „Keine Vorschau“ und warum, falls es etwas zu sagen gibt. */
const nothing = computed<{ reason?: string } | undefined>(() => {
  // Ungespeicherte Änderungen bleiben im Editor, was die Datei auch wird.
  if (props.editable) return undefined
  const current = props.preview
  const texts = t.value.files.preview
  if (current?.kind === 'none') {
    return {
      reason: current.tooLarge ? texts.imageTooLarge(megabytes(PREVIEW_IMAGE_BYTES)) : ''
    }
  }
  if (current?.kind === 'unavailable') {
    return {
      reason: {
        missing: texts.missing,
        outside: texts.outside,
        unreadable: texts.unreadable
      }[current.reason]
    }
  }
  return imageBroken.value ? { reason: texts.imageBroken } : undefined
})
const canOpen = computed(() => props.preview?.kind !== 'unavailable')
const isImage = computed(() => !props.editable && props.preview?.kind === 'image')
</script>

<template>
  <LoadingNotice v-if="!preview" class="notice" :label="t.files.preview.reading" />
  <div v-else-if="nothing" class="nothing">
    <h2>{{ t.files.preview.nothing }}</h2>
    <p v-if="nothing.reason" class="notice">{{ nothing.reason }}</p>
    <button v-if="canOpen" type="button" class="button" @click="emit('open')">
      {{ t.files.preview.openExternally }}
    </button>
  </div>
  <div v-else-if="isImage" class="image">
    <img
      v-if="imageUrl"
      :src="imageUrl"
      :alt="label"
      draggable="false"
      @error="imageBroken = true"
    />
  </div>
  <MarkdownView v-else-if="asMarkdown && html !== undefined" class="markdown" :html="html" />
  <LoadingNotice v-else-if="asMarkdown && pending" class="notice" :label="t.files.preview.rendering" />
  <FilePreviewCode v-else ref="code" :text="text" :html="html" :editable="editable" @input="emit('input', $event)" />
</template>

<style scoped>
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

/* Kariert, damit man auch dunkle Bilder ohne Hintergrund sieht. */
.image img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
  background: repeating-conic-gradient(var(--checker-light) 0 25%, var(--checker-dark) 0 50%) 0 0 / 16px 16px;
}
</style>
