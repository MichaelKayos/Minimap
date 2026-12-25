<script setup lang="ts">
/**
 * Das eingeschaltete Whiteboard mit seinen Dialogen (app-whiteboards/05). Die Dialoge stehen neben der Fläche, nicht in
 * ihr: Sonst zeichneten Klicks in einem Dialog auf dem Whiteboard.
 */
import { useTemplateRef, watch } from 'vue'
import { useWhiteboardFiles } from '../../composables/use-whiteboard-files'
import { useWhiteboardOpen } from '../../composables/use-whiteboard-open'
import { useWhiteboardPage } from '../../composables/use-whiteboard-page'
import { useWhiteboardToEditor } from '../../composables/use-whiteboard-to-editor'
import { useEnvironmentStore } from '../../stores/environment'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useWhiteboardStore } from '../../stores/whiteboard'
import { useWhiteboardStartStore } from '../../stores/whiteboard-start'
import WhiteboardOpenDialog from './WhiteboardOpenDialog.vue'
import WhiteboardSaveDialog from './WhiteboardSaveDialog.vue'
import WhiteboardSurface from './WhiteboardSurface.vue'

const store = useWhiteboardStore()
const surface = useTemplateRef('surface')
const page = useWhiteboardPage()
const environments = useEnvironmentStore()
const slots = usePluginSlotsStore()
const { key } = page
const files = useWhiteboardFiles(page, () => surface.value?.commitNote())
const { storage, naming } = files
const { listed, openList, closeList, openFile } = useWhiteboardOpen(page, files)
const { opening, openInEditor } = useWhiteboardToEditor(files)
useWhiteboardStartStore()
// Der Dialog gibt den Fokus an „Speichern“ zurück; nach dem Speichern ist der Knopf gesperrt.
watch(
  () => !!naming.value || !!listed.value || opening.value,
  (open) => !open && surface.value?.keepFocus(),
  { flush: 'post' }
)

async function close(): Promise<void> {
  if (await files.confirmLeave()) store.close()
}
</script>

<template>
  <WhiteboardSurface
    ref="surface"
    :page="key"
    :storage="storage"
    @open="openList"
    :editor="store.blank && !!slots.boardEditor"
    :locked="opening"
    @save="files.save()"
    @edit="openInEditor"
    @close="close"
  />
  <WhiteboardSaveDialog v-if="naming" v-bind="naming" @save="files.saveNamed" @close="files.cancelNaming()" />
  <WhiteboardOpenDialog
    v-if="listed"
    v-bind="listed"
    :root="environments.environment?.name ?? ''"
    @open="openFile"
    @close="closeList"
  />
</template>
