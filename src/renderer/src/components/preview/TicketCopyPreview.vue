<script setup lang="ts">
/**
 * Die Kopie eines Tickets in einem Worktree, nur zum Lesen (worktree-management/23):
 * „Datei öffnen“ eines Tickets, dessen Fassung aus einem Worktree gilt. Welche
 * Datei das ist, bestimmt der Hauptprozess (`workflow.showTicketCopy`), nie die
 * Seite; ihr Inhalt kommt wie bei `FilePreview` über `preview.update`. Kein
 * Editor, kein Menü der Datei: Beides meint Dateien der Umgebung, und der Pfad
 * ist der des Tickets im Hauptordner. Gilt keine Kopie mehr, sagt es das, statt
 * still die Datei im Hauptordner zu zeigen.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { FilePreview } from '../../../../shared/explorer'
import type { PaneId } from '../../../../shared/pane'
import { api } from '../../app/api'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useWindowKey } from '../../composables/use-window-key'
import { previewSlots } from '../../frame/pane-slots'
import { handlesEscape } from '../../preview/escape'
import {
  htmlFor,
  isMarkdownName,
  isOwnUpdate,
  isRenderPending,
  renderJobOf,
  type Rendered
} from '../../preview/file-view'
import { createRenderer } from '../../preview/renderer'
import { useViewStore } from '../../stores/view'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { visibleName } from '../../terminal/mention'
import FileGlyph from '../explorer/FileGlyph.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import BoardWorktreeHint from '../workflow/BoardWorktreeHint.vue'
import FilePreviewContent from './FilePreviewContent.vue'

const props = withDefaults(
  defineProps<{
    /** Der Pfad des Tickets relativ zur Umgebung, wie im Hauptordner. */
    path: string
    /** Der Ordner des Worktrees, nur für den Titel, bis der Hauptprozess seinen nennt. */
    worktree: string
    /** Das Feld, auch der Slot der Vorschau. */
    pane: PaneId
    /** Der Hauptbereich ist geteilt: Die Kopfzeile bekommt ein ✕. */
    split?: boolean
    /** Dieses Feld hat die Tastatur. */
    active?: boolean
  }>(),
  { split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const t = useMessages()
const mainView = useViewStore()
const workflowBoard = useWorkflowBoardStore()
/** Der Worktree im Titel: der, aus dem der Hauptprozess liest. */
const shownWorktree = ref(props.worktree)
const handle = usePaneHandle(() => props.pane)
const name = props.path.slice(props.path.lastIndexOf('/') + 1)
const label = visibleName(name)
const isMarkdown = isMarkdownName(name)

const preview = shallowRef<FilePreview>()
const text = computed(() => (preview.value?.kind === 'text' ? preview.value.text : undefined))
const job = computed(() =>
  renderJobOf({ text: text.value, asMarkdown: isMarkdown, fileName: name, uiLanguage: currentLanguage() })
)
const rendered = shallowRef<Rendered>()
const html = computed(() => htmlFor(rendered.value, job.value))
const pending = computed(() => isRenderPending(rendered.value, job.value))
const renderer = createRenderer(({ kind }, result) => {
  if (text.value !== undefined) rendered.value = { kind, ...result }
})
watch(
  () => [text.value, currentLanguage()],
  () => {
    if (text.value === undefined) rendered.value = undefined
    if (job.value) renderer.render(job.value)
  }
)

// Esc wie in der Vorschau einer Datei (app-rahmen/41, 42): erst das Vergrößern, dann zurück zum Raster.
useWindowKey((event) => {
  if (!handlesEscape(event, props.active)) return
  event.preventDefault()
  if (!mainView.restore()) emit('back')
})

/** Die Antwort des Hauptprozesses; scheitert die Anfrage, bleibt das Feld nicht beim Lesen stehen. */
async function askForCopy(): Promise<void> {
  try {
    const shown = await api.workflow.showTicketCopy({ slot: props.pane, path: props.path })
    if (shown.kind === 'shown') shownWorktree.value = shown.worktree
    if (shown.kind === 'main') preview.value = { kind: 'unavailable', reason: 'missing' }
  } catch {
    preview.value = { kind: 'unavailable', reason: 'unreadable' }
  }
}

/** Hält den Slot, solange diese Ansicht ihn zuletzt genommen hat (`pane-slots.ts`). */
const owner = {}
let unsubscribe: (() => void) | undefined
onMounted(() => {
  unsubscribe = api.preview.onUpdate((update) => {
    if (isOwnUpdate(update, { pane: props.pane, path: props.path })) preview.value = update.preview
  })
  previewSlots.claim(props.pane, owner)
  void askForCopy()
})
onBeforeUnmount(() => {
  unsubscribe?.()
  if (previewSlots.release(props.pane, owner)) api.preview.show({ slot: props.pane })
  renderer.close()
})
</script>

<template>
  <div class="ticket-copy">
    <header class="bar" :class="{ 'active-pane': split && active }" v-bind="handle">
      <div class="file-label">
        <h1 class="name" :title="label"><FileGlyph :name="name" /><bdi>{{ label }}</bdi></h1>
        <p class="path-line"><BoardWorktreeHint :worktree="shownWorktree" /></p>
      </div>
      <div class="preview-actions">
        <MaximizeButton :pane="pane" />
        <PaneCloseButton :pane="pane" :show-close="split" class="quiet square close" @close="emit('close')" />
      </div>
    </header>
    <div class="body" tabindex="0" :aria-label="t.files.preview.content">
      <FilePreviewContent
        :preview="preview"
        :editable="false"
        :label="label"
        :text="text"
        :as-markdown="isMarkdown"
        :html="html"
        :pending="pending"
        @open="workflowBoard.openTicketCopyExternally(path)"
      />
    </div>
  </div>
</template>

<style scoped>
/* Wie die Kopfzeile von `FilePreview.vue`, ohne Editor, Umschalter und Menü. */
.ticket-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--base);
}

.bar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 7px 12px;
  min-height: var(--header-height, 62px);
  box-sizing: border-box;
  padding: 9px 15px;
  white-space: nowrap;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.file-label {
  flex: 1 1 125px;
  min-width: 0;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
}

.name bdi {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.path-line {
  display: flex;
  min-width: 0;
  margin: 3px 0 0;
}

.preview-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.preview-actions .close {
  padding: 0;
}

.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.body > :deep(.notice) {
  margin: 0;
  padding: 16px;
  color: var(--muted);
}

.body > :deep(.nothing) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 28px 22px;
}

.body > :deep(.markdown) {
  padding: 16px clamp(16px, 4vw, 40px) 24px;
}
</style>
