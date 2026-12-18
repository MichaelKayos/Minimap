<script setup lang="ts">
/**
 * Ein Feld der Anordnung (app-rahmen/38, Begriff **Feld** in GLOSSARY.md): eine
 * Datei, eine Session als Terminal oder Leseansicht, eine Shell (terminal/42) oder leer. Es liegt an der
 * Stelle, die `split-view.ts` berechnet, und bleibt dieselbe Ansicht, solange
 * es lebt, auch wenn sich der Baum um es herum ändert. Ersetzt die zwei Hälften
 * (`TerminalHalf.vue`, `SecondHalf.vue`).
 */
import { computed, defineAsyncComponent, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { announce, buildAnnouncement } from '../../composables/use-announcer'
import { useMessages } from '../../composables/use-i18n'
import type { Pane } from '../../frame/layout'
import { worktreeFileOf, fileOf, readingOf, shellOf, terminalOf } from '../../frame/main-view'
import { paneElementId } from '../../frame/pane-element'
import { gitPaneOf, worktreePreviewOf } from '../../frame/pane-views'
import { boxStyle, type Box } from '../../sessions/split-view'
import { useManualStore } from '../../stores/manual'
import { useDragStore } from '../../stores/drag'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { unfinishedBuild } from '../../frame/workspace-view'
import FilePreview from '../preview/FilePreview.vue'
import PaneDropZones from './PaneDropZones.vue'
import PaneTerminal from '../terminal/PaneTerminal.vue'
import ShellPane from '../terminal/ShellPane.vue'
import ReadingView from '../sessions/ReadingView.vue'

const NativeChat = defineAsyncComponent(() => import('../sessions/NativeChat.vue'))
/** Ein leeres Feld lädt erst, wenn es eins gibt (Budget für den Einstieg, performance/02). */
const RunMonitor = defineAsyncComponent(() => import('../workflows/monitor/RunMonitor.vue'))
const EmptyPane = defineAsyncComponent(() => import('./EmptyPane.vue'))
const EmptyDropZone = defineAsyncComponent(() => import('./EmptyDropZone.vue'))
/** Die Worktree-Kopie eines Tickets (worktree-management/23) lädt erst, wenn es eine gibt. */
const TicketCopyPreview = defineAsyncComponent(() => import('../preview/TicketCopyPreview.vue'))
/** Der Diff aus der Git-Leiste (git/06) lädt erst, wenn es einen gibt. */
const WorktreeReview = defineAsyncComponent(() => import('../git-bar/WorktreeReview.vue'))
const GitDiffPane = defineAsyncComponent(() => import('../git-bar/GitDiffPane.vue'))
/** Der Diff aus der Ansicht eines Worktrees (worktree-management/30) lädt erst, wenn es einen gibt. */
const WorktreeDiffPane = defineAsyncComponent(() => import('../sessions/WorktreeDiffPane.vue'))
/** Die Tabelle der Remote-Branches (git-integration/11) lädt erst, wenn sie offen ist. */
const GitRemoteBranchesPane = defineAsyncComponent(() => import('../git-bar/GitRemoteBranchesPane.vue'))
const paneComponents = { diff: GitDiffPane, worktreeDiff: WorktreeDiffPane, remote: GitRemoteBranchesPane }

const props = defineProps<{ pane: Pane; box: Box | undefined; sessions: Session[] }>()
const emit = defineEmits<{ back: []; stage: [pane: string, stage: HTMLElement | undefined] }>()

const terminals = useTerminalsStore()
const mainView = useViewStore()
const drag = useDragStore()
const manual = useManualStore()
const t = useMessages()
const terminal = useTemplateRef('terminal')

const terminalId = computed(() => terminalOf(props.pane.content))
const readingId = computed(() => readingOf(props.pane.content))
const nativeSession = computed(() =>
  props.sessions.find((item) => item.kind === 'native' && item.id === (terminalId.value ?? readingId.value))
)
const filePath = computed(() => fileOf(props.pane.content))
const shellId = computed(() => shellOf(props.pane.content))
const worktreeFile = computed(() => worktreeFileOf(props.pane.content))
const worktreePreview = computed(() => worktreePreviewOf(props.pane.content))
const gitPane = computed(() => {
  const shown = gitPaneOf(props.pane.content, props.pane.id)
  return shown && { ...shown, component: paneComponents[shown.kind] }
})
function nativeTitle(session: Session) {
  return session.title ?? session.model ?? session.cwd
}
/** Mehr als ein Feld und dieses hat die Tastatur: hervorgehoben. */
const current = computed(() => mainView.isSplit && mainView.activePane === props.pane.id)
/** Ein anderes Feld ist vergrößert: Dieses bleibt angehängt, ist aber unsichtbar und ohne Tastatur. */
const covered = computed(() => mainView.maximized !== undefined && mainView.maximized !== props.pane.id)
const hasKeys = computed(() => !manual.visible && mainView.activePane === props.pane.id)
const sectionStyle = computed(() => (props.box ? boxStyle(props.box) : undefined))
const sectionTabIndex = computed(() => (props.box ? undefined : -1))
const fadeMode = computed(() => (fade.value ? 'steps' : 'steps-switch'))
const showDropZones = computed(() => drag.zonesShown && drag.draggedPane !== props.pane.id)
const showEmptyDropZone = computed(() => drag.centerShown && !props.pane.content && !props.pane.locked)

const shownBuild = computed(() => (terminalId.value ? terminals.builds.get(terminalId.value) : undefined))
/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
const build = computed(() => unfinishedBuild(shownBuild.value))
// Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
watch(shownBuild, (next, previous) => announce(buildAnnouncement(previous, next, t.value)))

/**
 * Die Schritte blenden nur über dem Terminal ihrer eigenen Session aus. Wechselt
 * das Feld zu einer anderen Session, verschwinden sie sofort (T18).
 */
const fade = ref(true)
let frame = 0
watch(
  terminalId,
  (_now, before) => {
    if (before === undefined) return
    fade.value = false
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => (fade.value = true))
  },
  { flush: 'pre' }
)

// Die Stelle für das Terminal meldet das Feld EnvironmentView, das das Terminal dorthin hängt.
watch(
  () => terminal.value?.stage ?? undefined,
  (stage) => emit('stage', props.pane.id, stage),
  { immediate: true, flush: 'post' }
)
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  emit('stage', props.pane.id, undefined)
})

/**
 * Ein Klick oder der Fokus im Feld macht es aktiv; nicht sein ✕ (`data-closes-pane`):
 * Wer ein Feld schließt, wählt es nicht, und der Verlauf merkt sich das Feld, das
 * vorher aktiv war (app-rahmen/44, user-interface/10).
 */
function activate(event: Event): void {
  if (event.target instanceof Element && event.target.closest('[data-closes-pane]')) return
  mainView.activate(props.pane.id)
}

function retry(): void {
  if (terminalId.value) terminals.retryAttach(terminalId.value)
}

/** Tasten während des Aufbaus gehen an das Terminal, sobald es steht. */
function typeAhead(event: KeyboardEvent): void {
  terminals.typeAhead(event, terminalId.value)
}
</script>

<template>
  <section
    class="field"
    :class="{ active: current, covered, maximized: mainView.maximized === pane.id, detail: !box }"
    :inert="covered"
    :style="sectionStyle"
    :tabindex="sectionTabIndex"
    :id="paneElementId(pane.id)"
    :data-pane="pane.id"
    @pointerdown.capture="activate"
    @focusin="activate"
  >
    <FilePreview
      v-if="filePath"
      :key="`file:${filePath}`"
      :path="filePath"
      :pane="pane.id"
      :class="{ current }"
      :split="mainView.isSplit"
      :active="hasKeys"
      shared-toolbar
      @back="emit('back')"
      @close="terminals.closePane(pane.id)"
    />
    <NativeChat
      v-else-if="nativeSession"
      :key="nativeSession.id"
      :session-id="nativeSession.id"
      :cwd="nativeSession.cwd"
      :pane="pane.id"
      :title="nativeTitle(nativeSession)"
    />
    <RunMonitor
      v-else-if="pane.content?.kind === 'workflowRun'"
      :run-id="pane.content.runId"
      :active="hasKeys"
      embedded
      @close="terminals.closePane(pane.id)"
    />
    <WorktreeReview
      v-else-if="worktreeFile?.review"
      :key="JSON.stringify(worktreeFile)"
      :pane="pane.id"
      :worktree="worktreeFile.worktree"
      :initial="{ path: worktreeFile.path, source: worktreeFile.review }"
      :class="{ current }"
    />
    <TicketCopyPreview
      v-else-if="worktreePreview"
      :key="worktreePreview.key"
      :path="worktreePreview.path"
      :worktree="worktreePreview.worktree"
      :worktree-file="worktreePreview.worktreeFile"
      :pane="pane.id"
      :class="{ current }"
      :split="mainView.isSplit"
      :active="hasKeys"
      @back="emit('back')"
      @close="terminals.closePane(pane.id)"
    />
    <component
      :is="gitPane.component"
      v-else-if="gitPane"
      :key="gitPane.key"
      v-bind="gitPane.props"
      :class="{ current }"
    />
    <PaneTerminal
      v-else-if="terminalId"
      ref="terminal"
      :placement="{ current }"
      :placement-style="undefined"
      headed
      :session-id="terminalId"
      :sessions="sessions"
      :pane="pane.id"
      :build="build"
      :fade="fadeMode"
      @retry="retry"
      @key="typeAhead"
    />
    <ShellPane
      v-else-if="shellId"
      ref="terminal"
      :key="`shell:${shellId}`"
      :shell-id="shellId"
      :pane="pane.id"
      :current="current"
    />
    <ReadingView
      v-else-if="readingId"
      :key="`reading:${readingId}`"
      :session-id="readingId"
      :sessions="sessions"
      :pane="pane.id"
      :class="{ current }"
      :active="hasKeys"
      @back="emit('back')"
    />
    <EmptyPane v-else :pane="pane.id" :unresolved="pane.unresolved" :class="{ current }" />
    <PaneDropZones v-if="showDropZones" :pane="pane.id" />
    <EmptyDropZone v-if="showEmptyDropZone" :pane="pane.id" />
  </section>
</template>

<style scoped>
.field {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--base);
}

/* Das aktive Feld: ein Rahmen, dazu die hervorgehobene Kopfzeile (Plan „Kopfzeile eines Feldes“). */
.field.active {
  outline: 1px solid var(--line-accent);
  outline-offset: -1px;
}

.field.detail {
  inset: 0;
}

/* Nicht `display: none`: Das Terminal behält seine Größe und seinen Platz. */
.field.covered {
  visibility: hidden;
}

.field.maximized {
  z-index: 1;
}

.field > :deep(*:not(.drop-zones)) {
  flex: 1;
  min-height: 0;
}
</style>
