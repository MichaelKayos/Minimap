<script setup lang="ts">
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useImageZoom } from '../../composables/use-image-zoom'
import { useExplorerStore } from '../../stores/explorer'
import type { DocumentImage } from '../../preview/document-image'
import { picturePng } from '../../preview/image-copy'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ images: DocumentImage[]; initial: DocumentImage; fullscreen?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const title = useId()
const messages = useMessages()
const labels = computed(() => messages.value.imageViewer)
const current = shallowRef(props.initial)
const index = computed(() => props.images.indexOf(current.value))
const feedback = ref<'copied' | 'failed'>()
const stage = useTemplateRef<HTMLElement>('stage')
const { manual, scale, style, set, zoom, begin, move, end } = useImageZoom(stage, () => current.value)
watch(
  index,
  (value) => {
    if (value < 0) emit('close')
  },
  { immediate: true }
)

function step(direction: number) {
  const count = props.images.length
  if (count < 2) return
  current.value = props.images[(index.value + direction + count) % count]!
  feedback.value = undefined
}

function key(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const actions: Record<string, () => void> = {
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    '+': () => zoom(1.25),
    '=': () => zoom(1.25),
    '-': () => zoom(0.8),
    '0': () => void set(1),
    f: () => void set()
  }
  if (event.shiftKey && event.key.startsWith('Arrow')) {
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -64 : 64
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    stage.value?.scrollBy(vertical ? 0 : direction, vertical ? direction : 0)
  } else {
    const action = actions[event.key]
    if (!action) return
    action()
  }
  event.preventDefault()
  event.stopPropagation()
}

async function copy() {
  const image = current.value
  const data = await picturePng(image).catch(() => undefined)
  const copied = data && (await api.clipboard.writeImage(data).catch(() => undefined))
  if (current.value === image) feedback.value = copied?.ok ? 'copied' : 'failed'
}

function reveal() {
  if (!current.value.path) return
  useExplorerStore().showEntry(current.value.path)
  emit('close')
}
</script>
<template>
  <ModalDialog
    class="modal-dialog image-viewer"
    :class="{ fullscreen }"
    :aria-labelledby="title"
    return-focus
    @close="emit('close')"
    @keydown="key"
  >
    <header class="dialog-heading">
      <h1 :id="title">{{ current.alt || labels.title }}</h1>
      <span class="count" aria-live="polite">{{ labels.position(index + 1, images.length) }}</span>
      <button
        type="button"
        class="button quiet close"
        :aria-label="messages.sessionDialogs.closeDialog"
        autofocus
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <figure>
      <div
        ref="stage"
        class="image-stage"
        tabindex="0"
        :aria-label="labels.pan"
        @pointerdown="begin"
        @pointermove="move"
        @pointerup="end"
        @lostpointercapture="end"
        @dblclick.stop="manual === undefined ? set(1) : set()"
      >
        <img :src="current.url" :alt="current.alt" draggable="false" :style="style" />
      </div>
      <figcaption v-if="current.title">{{ current.title }}</figcaption>
    </figure>
    <footer class="viewer-actions">
      <div v-if="images.length > 1">
        <button
          type="button"
          class="button previous"
          :aria-label="labels.previous"
          :title="labels.previous"
          @click="step(-1)"
        >
          <AppIcon name="right" />
        </button>
        <button type="button" class="button" :aria-label="labels.next" :title="labels.next" @click="step(1)">
          <AppIcon name="right" />
        </button>
      </div>
      <div>
        <button type="button" class="button zoom-out" :aria-label="labels.out" :title="labels.out" @click="zoom(0.8)">
          −
        </button>
        <output>{{ Math.round(scale * 100) }} %</output>
        <button type="button" class="button zoom-in" :aria-label="labels.in" :title="labels.in" @click="zoom(1.25)">
          <AppIcon name="plus" />
        </button>
      </div>
      <div>
        <button type="button" class="button fit" :aria-pressed="manual === undefined" @click="set()">
          {{ labels.fit }}
        </button>
        <button type="button" class="button original" :aria-pressed="manual === 1" @click="set(1)">
          {{ labels.original }}
        </button>
      </div>
      <div>
        <button type="button" class="button copy-image" @click="copy">{{ labels.copy }}</button>
        <button v-if="current.path" type="button" class="button show-file" @click="reveal">{{ labels.reveal }}</button>
      </div>
      <span v-if="feedback" role="status">{{ labels[feedback] }}</span>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.image-viewer.fullscreen[open] {
  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  border: none;
  border-radius: 0;
}
.image-viewer[open] {
  display: flex;
  flex-direction: column;
  width: min(94vw, 1440px);
  height: 90vh;
}
h1 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.count {
  margin-left: auto;
  white-space: nowrap;
  color: var(--muted);
}
figure {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 100px;
  margin: 0;
}
.image-stage {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: var(--base);
  touch-action: none;
  cursor: grab;
  outline-offset: -3px;
}
.image-stage:active {
  cursor: grabbing;
}
.image-stage img {
  flex: none;
  margin: auto;
  user-select: none;
}
figcaption {
  padding: 8px 16px;
  text-align: center;
  overflow-wrap: anywhere;
  max-height: 20%;
  overflow: auto;
}
.viewer-actions,
.viewer-actions div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
.viewer-actions {
  justify-content: center;
  padding: 10px;
  gap: 8px 18px;
  border-top: 1px solid var(--line);
  font-size: var(--text-m);
}
.viewer-actions .button {
  min-height: 30px;
  padding: 4px 8px;
}
.viewer-actions [aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
.previous :deep(svg) {
  transform: rotate(180deg);
}
output {
  min-width: 6ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
</style>
