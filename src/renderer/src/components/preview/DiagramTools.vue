<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  ref,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
  watchEffect
} from 'vue'
import { api } from '../../app/api'
import { useDiagramExport } from '../../composables/use-diagram-export'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import { diagramParts, diagramPicture } from '../../preview/diagram-picture'
import type { DocumentImage } from '../../preview/document-image'
import { picturePng } from '../../preview/image-copy'
import ModalDialog from '../ui/ModalDialog.vue'

const ImageViewer = defineAsyncComponent(() => import('./ImageViewer.vue'))
const props = defineProps<{ block: HTMLElement; path?: string | undefined }>()
const messages = useMessages()
const labels = computed(() => messages.value.diagrams)
const edits = useEditingStore()
const controls = props.block.querySelector<HTMLElement>('.diagram-tools')
const code = props.block.querySelector('pre')
const svg = props.block.querySelector('svg')!
const source = ref(false)
const tone = ref('document')
const viewer = shallowRef<DocumentImage>()
const trigger = useTemplateRef('trigger')
// Während der Bildaufbereitung ist der Auslöser deaktiviert und verliert seinen Fokus.
watch(
  viewer,
  (image) => {
    if (!image) trigger.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
const title = useId()
let disposed = false

async function png() {
  const image = await diagramPicture(svg, labels.value.diagram)
  if (!image) return undefined
  try {
    return await picturePng(image)
  } finally {
    URL.revokeObjectURL(image.url)
  }
}
const { busy, run, feedback, format, name, problem, copy, ask, save } = useDiagramExport(() => props.path, {
  png,
  parts: () => diagramParts(svg),
  exportDiagram: (request) => edits.exportDiagram(request),
  writeText: () => api.clipboard.writeText(code?.textContent ?? '').catch(() => undefined),
  disposed: () => disposed
})

watchEffect(() => {
  props.block.setAttribute('data-tone', tone.value)
  props.block.toggleAttribute('data-source', source.value)
  if (code) code.hidden = !source.value
  svg.style.display = source.value ? 'none' : ''
})
function close() {
  if (viewer.value) URL.revokeObjectURL(viewer.value.url)
  viewer.value = undefined
}
onBeforeUnmount(() => {
  disposed = true
  close()
})
function enlarge() {
  void run(async () => {
    const image = await diagramPicture(svg, labels.value.diagram).catch(() => undefined)
    if (!image) feedback.value = labels.value.failed
    else if (disposed) URL.revokeObjectURL(image.url)
    else viewer.value = image
  })
}
</script>
<template>
  <Teleport v-if="controls" :to="controls">
    <select v-model="tone" :aria-label="labels.theme">
      <option v-for="(label, key) in labels.themes" :key="key" :value="key">{{ label }}</option>
    </select>
    <button class="button diagram-source" type="button" :aria-pressed="source" @click="source = !source">
      {{ source ? labels.show : labels.source }}
    </button>
    <button class="button diagram-copy" type="button" @click="copy">{{ labels.copy }}</button>
    <button ref="trigger" class="button diagram-full" type="button" :disabled="busy" @click="enlarge">
      {{ labels.large }}
    </button>
    <button v-if="path" class="button diagram-svg" type="button" :title="labels.title(labels.svg)" @click="ask('svg')">
      {{ labels.svg }}
    </button>
    <button v-if="path" class="button diagram-png" type="button" :title="labels.title(labels.png)" @click="ask('png')">
      {{ labels.png }}
    </button>
    <span role="status">{{ feedback }}</span>
  </Teleport>
  <ImageViewer v-if="viewer" :initial="viewer" :images="[viewer]" fullscreen @close="close" />
  <ModalDialog
    v-if="format && path"
    class="modal-dialog diagram-export"
    :aria-labelledby="title"
    return-focus
    :busy="busy"
    @close="format = undefined"
  >
    <header class="dialog-heading"><h1 :id="title">{{ labels.title(labels[format]) }}</h1></header>
    <form @submit.prevent="save">
      <label>{{ labels.name }}<input v-model="name" autofocus required maxlength="140" :disabled="busy" /></label>
      <p>{{ labels.destination(path) }}</p>
      <p v-if="problem" role="alert" class="failure">{{ problem }}</p>
      <footer class="actions">
        <button class="button quiet" type="button" :disabled="busy" @click="format = undefined">
          {{ messages.files.editing.cancel }}
        </button>
        <button class="button primary" :disabled="busy || !name.trim()" type="submit">{{ labels.save }}</button>
      </footer>
    </form>
  </ModalDialog>
</template>
<style scoped>
.diagram-export {
  width: min(440px, calc(100vw - 32px));
}
label,
p {
  display: grid;
  gap: 5px;
  margin: 14px 16px;
  overflow-wrap: anywhere;
}
input {
  min-width: 0;
}
p {
  color: var(--muted);
}
.failure {
  color: var(--red);
}
</style>
