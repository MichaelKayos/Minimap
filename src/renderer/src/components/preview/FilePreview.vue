<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { previewSlots } from '../../frame/pane-slots'
import { useSettingsStore } from '../../stores/settings'
import { useMessages } from '../../composables/use-i18n'
import { isMarkdownName, previewNames, savesOnRequest } from '../../preview/file-view'
import ContextMenu from '../ui/ContextMenu.vue'
import { useExternalChanges } from '../../composables/use-markdown-changes'
import { useFileViews } from '../../composables/use-file-views'
import { usePreviewFeed } from '../../composables/use-preview-feed'
import { usePreviewPlace } from '../../composables/use-preview-place'
import { leaveKind, leaveOnEscape } from '../../preview/escape'
import { useEditingStore } from '../../stores/editing'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useViewHistoryStore } from '../../stores/view-history'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewPanesStore } from '../../stores/view-panes'
import { useViewOpenStore } from '../../stores/view-open'
import { useMarkdownDraft } from '../../composables/use-markdown-draft'
import DocumentConflict from './DocumentConflict.vue'
import DraftNotice from './DraftNotice.vue'
import FilePreviewNotices from './FilePreviewNotices.vue'
import FilePreviewBar from './FilePreviewBar.vue'
import DocumentActions from './DocumentActions.vue'
import TaskProgress from './TaskProgress.vue'
import DocumentLayout from './DocumentLayout.vue'
import FilePreviewContent from './FilePreviewContent.vue'
import { api } from '../../app/api'
import { useExternalOpen } from '../../composables/use-external-open'
import { useWindowKey } from '../../composables/use-window-key'
import { followCommands } from '../../menus/window-commands'

/**
 * Eine Datei der Umgebung. Text, den die Vorschau ganz lesen kann, ist selbst der
 * Editor; alles andere ist nur zum Lesen. Für jede Datei entsteht die Ansicht
 * neu. Der Inhalt ist nicht vertrauenswürdig.
 */
// Erst bei einer HTML-Datei: Rahmen und Leiste gehören nicht in den Start.
const HtmlView = defineAsyncComponent(() => import('./HtmlView.vue'))

const props = withDefaults(
  defineProps<{
    path: string
    /** In welchem Feld des Hauptbereichs die Datei steht: seine ID, auch der Slot der Vorschau. */
    pane: PaneId
    /** Der Hauptbereich ist geteilt: Die Kopfzeile bekommt ein ✕. */
    split?: boolean
    /** Nur das aktive Feld reagiert auf die Tastatur. */
    active?: boolean
    /** Raster ist bereits in der gemeinsamen Kopfzeile erreichbar. */
    sharedToolbar?: boolean
  }>(),
  { split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const t = useMessages()
const settings = useSettingsStore()
const mainViewTabs = useViewTabsStore()
const mainViewOpen = useViewOpenStore()
const mainViewPanes = useViewPanesStore()
const { name, label, pathLabel } = previewNames(props.path)
/** Das Öffnen im Standardprogramm: läuft es noch, und warum es nicht ging. */
const { opening, failure: openFailure, label: openLabel, open: openExternally } = useExternalOpen()
const content = useTemplateRef('content')
const conflict = useTemplateRef('conflict')
const body = useTemplateRef<HTMLElement>('body')
const navigation = useTemplateRef('navigation')
/** Der Text im Editor und was beim Speichern und bei Änderungen von außen gilt. */
const feed = usePreviewFeed(
  {
    path: props.path,
    pane: props.pane,
    name: label,
    isMarkdown: isMarkdownName(name),
    area: () => content.value?.area,
    focused: () => document.activeElement,
    canSave: () => !conflict.value?.open && savesOnRequest(props.active, editable.value),
    held: () => mainViewTabs.paneOfFile(props.path) !== undefined
  },
  {
    edits: useEditingStore(),
    slots: previewSlots,
    preview: api.preview,
    followSave: (save) => followCommands({ save }),
    clearFailure: () => (openFailure.value = '')
  }
)
const { preview, firstVersion, session, diskHash, settled, reload } = feed
const { model } = session
const views = useFileViews({
  name,
  preview: () => preview.value,
  editing: () => model.editing.value,
  draft: () => model.draft.value,
  mode: settings.values.markdownMode,
  notice: () => model.notice.value,
  reader: () => settings.values.markdownReader
})
const { isMarkdown, showSource, mode, canvasMode, editable, paged, text, asMarkdown, markdownSource } = views
const { frameUrl, htmlTooLarge, showCanvas, canvasBanner, modeSwitch, truncated, noticeText } = views
const { readerPresentation, renderedHtml, pending, blocks, renderedSource, taskSource, ownView } = views
const external = useExternalChanges(model)
const dirty = model.dirty

const { readerBody, switchTo, fromReader, menu } = usePreviewPlace(
  views,
  {
    path: props.path,
    active: () => props.active,
    jump: () => mainViewOpen.jumpOf(props.pane),
    preview: () => preview.value,
    content: () => content.value,
    body,
    reveal: (target) => navigation.value?.reveal(target)
  },
  {
    take: (target) => mainViewOpen.takeJump(props.pane, target),
    remember: () => useViewHistoryStore().jump(),
    missingHeading: () => (openFailure.value = t.value.files.markdown.missingHeading)
  }
)

/** Zurück zur Übersicht oder, in der geteilten Ansicht, dieses Feld schließen. */
const leave = (how: 'back' | 'close' = leaveKind(props.split)) => (how === 'close' ? emit('close') : emit('back'))
const onEscape = {
  back: () => emit('back'),
  exitFocus: () => useDocumentFocusStore().exit(),
  restore: () => mainViewPanes.restore()
}
const backup = isMarkdown ? useMarkdownDraft(props.path, session, preview, settled) : undefined
useWindowKey((event) => leaveOnEscape(event, props.active, onEscape))
onMounted(feed.start)
onBeforeUnmount(feed.stop)
</script>

<template>
  <div class="file-preview">
    <FilePreviewBar
      v-model:show-source="showSource"
      :mode="mode"
      @update:mode="switchTo"
      :path="path"
      :pane="pane"
      :name="name"
      :label="label"
      :path-label="pathLabel"
      :dirty="dirty"
      :markdown="isMarkdown"
      :saving="model.saving.value"
      :editable="editable"
      :mode-switch="modeSwitch"
      :split="split"
      :active="active"
      :shared-toolbar="sharedToolbar"
      @leave="leave"
      @reload="reload"
    >
      <template #document-actions>
        <DocumentActions
          :opening="firstVersion"
          :disk-hash="diskHash"
          :as-markdown="asMarkdown"
          :mode-switch="modeSwitch"
          :deferred="paged === 'deferred'"
          :editable="editable"
          :text="text"
          :path="path"
          :navigation="navigation"
          @restore="session.input"
        />
      </template>
    </FilePreviewBar>
    <p v-if="model.historyFailed.value" class="notice-banner" role="alert">{{ t.files.history.saveFailed }}</p>
    <DraftNotice v-if="backup" :backup="backup" />
    <FilePreviewNotices
      :truncated="truncated"
      :opening="opening"
      :open-label="openLabel"
      :open-failure="openFailure"
      :notice-text="noticeText"
      :failure="model.failure.value"
      :canvas-banner="canvasBanner"
      @open="openExternally(path)"
      @reload="session.reloadFromDisk"
      @keep="session.keepMine"
    />
    <DocumentConflict v-if="isMarkdown" ref="conflict" :model="model" :pane="pane" />
    <TaskProgress
      :body="readerBody"
      :source="taskSource"
      :session="session"
      :blocks="blocks"
      :edit="content?.changeTask"
    />
    <DocumentLayout
      :active="active"
      ref="navigation"
      :change="isMarkdown ? external : undefined"
      @acknowledge="external = undefined"
      :blocks="blocks"
      :source="renderedSource"
      :path="path"
      @source="switchTo('source', $event)"
      :body="readerBody"
      :html="asMarkdown ? renderedHtml : undefined"
    >
      <div
        ref="body"
        class="body"
        @dblclick="fromReader"
        @contextmenu="fromReader"
        v-bind="readerPresentation"
        :class="{ 'markdown-split': markdownSource && asMarkdown, 'has-canvas': showCanvas, 'has-frame': frameUrl }"
        tabindex="0"
        :aria-label="t.files.preview.content"
      >
        <!-- Bleibt auch hinter dem Quelltext stehen, damit eine wieder gültige Datei sich zeigt. -->
        <component
          :is="ownView.component"
          v-if="ownView"
          v-show="showCanvas"
          :path="path"
          :pane="pane"
          :active="active"
          @mode="canvasMode = $event"
          @close="leave()"
        />
        <HtmlView
          v-if="frameUrl"
          :url="frameUrl"
          :title="t.files.preview.frameTitle(label)"
          :pane="pane"
          :path="path"
        />
        <FilePreviewContent
          v-else-if="!showCanvas"
          ref="content"
          :preview="preview"
          :label="label"
          :text="text"
          :context="{ profile: 'file', path, editable, pane }"
          :as-markdown="asMarkdown"
          :markdown-source="markdownSource"
          :blocks="blocks"
          :html="renderedHtml"
          :pending="pending"
          :html-too-large="htmlTooLarge"
          :opening="opening"
          @open="openExternally(path)"
          @input="session.input"
        />
      </div>
    </DocumentLayout>
    <Teleport v-if="menu" to="body"
      ><ContextMenu
        :items="menu.items"
        :label="t.files.markdown.editBlock"
        :x="menu.x"
        :y="menu.y"
        @close="menu = undefined"
    /></Teleport>
  </div>
</template>

<style scoped src="./file-preview.css"></style>
