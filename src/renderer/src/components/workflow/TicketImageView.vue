<script setup lang="ts">
/**
 * Ein Bild aus einem Ticket in den Details (workflow-board/42): geladen über eine
 * `blob:`-Adresse, die beim Wechsel und beim Ausblenden wieder frei wird. Ein
 * Klick öffnet es groß in der Vorschau, das Bild einer Fassung aus einem
 * Worktree mit dem Programm des Systems (worktree-management/12). Fehlt es oder darf es nicht angezeigt
 * werden, steht an seiner Stelle der Grund.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ticketAssetPath } from '../../../../shared/workflow/markdown'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { loadTicketImage, type LoadedTicketImage } from '../../workflow/workflow-images'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  ticketPath: string
  /** Der Worktree der geltenden Fassung (worktree-management/12): Ihre Bilder liest der Hauptprozess dort. */
  worktree?: string | undefined
  src: string
  alt: string
  index: number
}>()
const workflowBoard = useWorkflowBoardStore()
const t = useMessages()

const loaded = ref<LoadedTicketImage>()
/** Der Name des Bildes: sein Alt-Text, sonst „Bild 1“. */
const label = computed(() => props.alt || t.value.workflow.images.preview(props.index))
const openLabel = computed(() =>
  props.worktree ? t.value.workflow.images.openWithSystem(label.value) : t.value.workflow.images.open(label.value)
)
const assetPath = computed(() => ticketAssetPath(props.ticketPath, props.src))

let shown: string | undefined
function release(): void {
  if (shown) URL.revokeObjectURL(shown)
  shown = undefined
}

let request = 0
watch(
  // Wechselt die geltende Fassung, kommt das Bild aus einem anderen Ordner.
  () => [props.ticketPath, props.src, props.worktree] as const,
  async ([ticketPath, src]) => {
    const mine = ++request
    release()
    loaded.value = undefined
    const result = await loadTicketImage(ticketPath, src)
    if (mine !== request) {
      if ('url' in result) URL.revokeObjectURL(result.url)
      return
    }
    if ('url' in result) shown = result.url
    loaded.value = result
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  request++
  release()
})

function open(): void {
  if (assetPath.value)
    void workflowBoard.openTicketImage({ path: props.ticketPath, worktree: props.worktree }, props.src, assetPath.value)
}
</script>

<template>
  <div class="ticket-image">
    <button
      v-if="loaded && 'url' in loaded"
      type="button"
      class="image-button"
      :title="openLabel"
      :aria-label="openLabel"
      :disabled="!assetPath"
      @click="open"
    >
      <img :src="loaded.url" :alt="label" />
    </button>
    <div v-else class="placeholder" role="status">
      <AppIcon v-if="loaded" name="file" class="small" />
      <span>{{ loaded && 'text' in loaded ? loaded.text : t.workflow.images.loading }}</span>
    </div>
  </div>
</template>

<style scoped>
.ticket-image {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

/* Das Bild so breit wie der Bereich, höchstens so groß wie es ist. */
.image-button {
  display: block;
  max-width: 100%;
  padding: 0;
  overflow: hidden;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: zoom-in;
}

.image-button:hover:not(:disabled) {
  border-color: var(--line-hover);
}

.image-button:disabled {
  cursor: default;
}

.image-button img {
  display: block;
  max-width: 100%;
  max-height: 480px;
  height: auto;
  object-fit: contain;
}

/* Laden und Gründe: eine ruhige Fläche in Höhe einer kleinen Vorschau. */
.placeholder {
  align-self: stretch;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 72px;
  padding: 12px;
  box-sizing: border-box;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.placeholder .ui-icon {
  flex: none;
}
</style>
