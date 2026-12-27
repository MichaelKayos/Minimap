<script setup lang="ts">
/**
 * Ein Board der Bibliothek im vorhandenen Canvas-Editor (whiteboard-canvas/01, Spec Entscheidungen 2
 * und 35). Dieselbe Datei hat hier und im Explorer dasselbe Dokument; Schreiben, Zusammenführen
 * und Konflikte laufen über `CanvasView` wie in der Vorschau.
 *
 * Die Zeichenfläche reicht ohne Innenabstand an Kopf- und Fußzeile und an die Seitenleisten
 * (whiteboard-canvas/07, Spec Entscheidungen 6 und 32); Boardname und „Inhalt“ schweben oben links.
 * Einen Zurück-Knopf gibt es nicht: Die Seitenleiste führt zur Bibliothek und fragt vorher das Board
 * (`stores/whiteboard-editor.ts`). Lässt sich die Datei nicht zeigen, stehen statt der Fläche Grund und Rückweg da;
 * die Ansicht bleibt dahinter bestehen und folgt der Datei.
 */
import { computed, defineAsyncComponent, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import type { CanvasMode } from '../../canvas/notice'
import type { OpenWhiteboard } from '../../stores/whiteboard-library'
import { useWhiteboardEditorStore } from '../../stores/whiteboard-editor'
import { useWhiteboardPreviewsStore } from '../../stores/whiteboard-previews'
import type { PreviewProblem } from '../../whiteboards/board-preview'
import WhiteboardUnreadable from './WhiteboardUnreadable.vue'

// Der Editor gehört erst beim Öffnen eines Boards zum geladenen Code, wie in der Vorschau.
const CanvasView = defineAsyncComponent(() => import('../canvas/CanvasView.vue'))

const props = defineProps<{ board: OpenWhiteboard }>()
const emit = defineEmits<{ close: [] }>()

const canvas = useTemplateRef<{ confirmLeave(): Promise<boolean> }>('canvas')

/** Zurück zur Bibliothek erst, wenn alles geschrieben oder verworfen ist, wie beim Schließen eines Feldes. */
const unregister = useWhiteboardEditorStore().register(async () => (await canvas.value?.confirmLeave()) ?? true)
onBeforeUnmount(unregister)

/** „Schließen“ im Hinweis der Canvas oder unter dem Grund: Ungeschriebenes fragt vorher. */
async function close(): Promise<void> {
  if ((await canvas.value?.confirmLeave()) ?? true) emit('close')
}

const mode = shallowRef<CanvasMode>('loading')
const previews = useWhiteboardPreviewsStore()
// Der Stand sagt nur, dass die Datei nicht da ist; warum, weiß wie bei der Kachel das Lesen.
watch(mode, (now) => now === 'unavailable' && previews.refresh(props.board))

/** Warum statt der Fläche nur ein Grund dasteht. */
const problem = computed((): PreviewProblem | undefined => {
  if (mode.value === 'invalidAtStart') return 'invalid'
  if (mode.value === 'tooLarge') return 'tooLarge'
  if (mode.value !== 'unavailable') return undefined
  const read = previews.previewOf(props.board)
  return read?.kind === 'problem' ? read.problem : 'unreadable'
})
</script>

<template>
  <section class="whiteboard-editor" aria-labelledby="whiteboard-editor-title">
    <WhiteboardUnreadable
      v-if="problem"
      :name="board.name"
      heading-id="whiteboard-editor-title"
      :problem="problem"
      @close="close"
    />
    <CanvasView
      v-show="!problem"
      ref="canvas"
      :key="`${board.scope}:${board.path}`"
      :path="board.path"
      :scope="board.scope"
      :name="board.name"
      heading-id="whiteboard-editor-title"
      active
      @mode="mode = $event"
      @close="close"
    />
  </section>
</template>

<style scoped>
.whiteboard-editor {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
</style>
