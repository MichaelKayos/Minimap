<script setup lang="ts">
/**
 * Die Kopie eines Tickets in einem Worktree, nur zum Lesen (worktree-management/23):
 * „Datei öffnen“ eines Tickets, dessen Fassung aus einem Worktree gilt. Welche
 * Datei das ist, bestimmt der Hauptprozess (`workflow.showTicketCopy`), nie die
 * Seite; ihr Inhalt kommt wie bei `FilePreview` über `preview.update`. Kein
 * Editor, kein Menü der Datei: Beides meint Dateien der Umgebung, und der Pfad
 * ist der des Tickets im Hauptordner. Gilt keine Kopie mehr, sagt es das, statt
 * still die Datei im Hauptordner zu zeigen. Mit `worktreeFile` dasselbe für
 * eine Datei eines Worktrees neben dem Ordner (worktree-management/16), etwa
 * Programmcode aus seiner Ansicht: `path` relativ zum Worktree, gelesen über
 * `git.showWorktreeFile`.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { EntryPath } from '../../../../shared/brands'
import { entryName, type FilePreview } from '../../../../shared/explorer'
import type { PaneId } from '../../../../shared/pane'
import { api } from '../../app/api'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSettingsStore } from '../../stores/settings'
import { readerStyle } from '../../preview/reader-style'
import { useMessages } from '../../composables/use-i18n'
import { useRenderedPreview } from '../../composables/use-rendered-preview'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useWindowKey } from '../../composables/use-window-key'
import { previewSlots } from '../../frame/pane-slots'
import { handlesEscape } from '../../preview/escape'
import { isMarkdownName, isOwnUpdate } from '../../preview/file-view'
import { useViewPanesStore } from '../../stores/view-panes'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { visibleName } from '../../terminal/mention'
import FileGlyph from '../explorer/FileGlyph.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import WorktreeDiffButton from '../sessions/WorktreeDiffButton.vue'
import FilePreviewContent from './FilePreviewContent.vue'
import BoardWorktreeHint from '../workflow/BoardWorktreeHint.vue'
import { ticketRef } from '../../../../shared/workflow/ticket-ref'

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
    /** Die Datei `path` des Worktrees selbst, nicht die Kopie eines Tickets (worktree-management/16). */
    worktreeFile?: boolean
  }>(),
  { split: false, active: true, worktreeFile: false }
)
const emit = defineEmits<{ back: []; close: [] }>()

const t = useMessages()
const slots = usePluginSlotsStore()
const settings = useSettingsStore()
const mainViewPanes = useViewPanesStore()
const workflowBoard = useWorkflowBoardStore()
/** Der Worktree im Titel: der, aus dem der Hauptprozess liest. */
const shownWorktree = ref(props.worktree)
const handle = usePaneHandle(() => props.pane)
const name = entryName(props.path)
const label = visibleName(name)
const isMarkdown = isMarkdownName(name)
// Eine fremde Worktree-Datei hat keine Pfadbasis in der aktuellen Umgebung.
const profile = props.worktreeFile ? 'file' : 'ticket'

const preview = shallowRef<FilePreview>()
const text = computed(() =>
  preview.value?.kind === 'text' && !preview.value.markdownMode ? preview.value.text : undefined
)
const { html, pending } = useRenderedPreview(text, ref(isMarkdown), name, profile)

// Esc wie in der Vorschau einer Datei (app-rahmen/41, 42): erst das Vergrößern, dann zurück zum Raster.
useWindowKey((event) => {
  if (!handlesEscape(event, props.active)) return
  event.preventDefault()
  if (!mainViewPanes.restore()) emit('back')
})

/** Die Antwort des Hauptprozesses; scheitert die Anfrage, bleibt das Feld nicht beim Lesen stehen. */
async function askForCopy(): Promise<void> {
  try {
    if (props.worktreeFile) return await askForWorktreeFile()
    const shown = await api.workflow.showTicketCopy({ slot: props.pane, path: props.path })
    if (shown.kind === 'shown') shownWorktree.value = shown.worktree
    if (shown.kind === 'main') preview.value = { kind: 'unavailable', reason: 'missing' }
  } catch {
    preview.value = { kind: 'unavailable', reason: 'unreadable' }
  }
}

/** Die Datei des Worktrees: Kennt der Hauptprozess sie nicht, sagt das Feld es, statt nichts zu zeigen. */
async function askForWorktreeFile(): Promise<void> {
  const file = props.path as EntryPath
  const shown = await api.git.showWorktreeFile({ slot: props.pane, path: props.worktree, file })
  if (shown.kind === 'unknown') preview.value = { kind: 'unavailable', reason: 'missing' }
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
})
</script>

<template>
  <div class="ticket-copy">
    <header class="bar preview-bar" :class="{ 'active-pane': split && active }" v-bind="handle">
      <div class="file-label">
        <h1 class="name preview-name" :title="label"><FileGlyph :name="name" /><bdi>{{ label }}</bdi></h1>
        <p class="path-line">
          <!-- Eine Datei eines Worktrees ist kein Ticket: Den Worktree zeigt der Kern selbst (erweiterungen/26). -->
          <BoardWorktreeHint v-if="worktreeFile" :worktree="shownWorktree" />
          <template v-else>
            <component
              :is="hint"
              v-for="(hint, index) in slots.ticketHints"
              :key="`plugin-hint-${index}`"
              :ticket="ticketRef(path, shownWorktree, 'copy')"
            />
          </template>
        </p>
      </div>
      <div class="preview-actions">
        <WorktreeDiffButton v-if="worktreeFile" :path="path" :worktree="worktree" />
        <MaximizeButton :pane="pane" />
        <PaneCloseButton
          :pane="pane"
          :show-close="split || mainViewPanes.canClosePane(pane)"
          class="close"
          @close="emit('close')"
        />
      </div>
    </header>
    <div
      class="body"
      :data-reader-theme="isMarkdown && profile === 'file' ? settings.values.markdownReader.theme : undefined"
      :style="isMarkdown && profile === 'file' ? readerStyle(settings.values.markdownReader) : undefined"
      tabindex="0"
      :aria-label="t.files.preview.content"
    >
      <FilePreviewContent
        :preview="preview"
        :label="label"
        :text="text"
        :context="{ profile }"
        :as-markdown="isMarkdown"
        :html="html"
        :pending="pending"
        :read-only="worktreeFile"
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

/* Name und Hinweise in einer Zeile: Die Hinweise kürzen zuerst, dann der Name. */
.file-label {
  display: flex;
  flex: 1 1 125px;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.name {
  flex: 0 1 auto;
  min-width: 0;
}

.name bdi {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.path-line {
  display: flex;
  flex: 0 1000 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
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
</style>
