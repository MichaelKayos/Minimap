<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Environment } from '../../../shared/environment'
import { sessionStatuses } from '../../../shared/session'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { isComplete, stepLine, type Build } from '../start-steps'
import { statusClass, statusWord, stopPhaseLabel } from '../status'
import { useExplorerStore } from '../stores/explorer'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import ReadingView from './ReadingView.vue'
import ArchiveList from './ArchiveList.vue'
import EndedList from './EndedList.vue'
import EdgeDropZones from './EdgeDropZones.vue'
import FileExplorer from './FileExplorer.vue'
import FilePreview from './FilePreview.vue'
import FileSearch from './FileSearch.vue'
import LoadingNotice from './LoadingNotice.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import StopQuestionDialog from './StopQuestionDialog.vue'
import SessionHeader from './SessionHeader.vue'
import SessionPicker from './SessionPicker.vue'
import SessionSwitcher from './SessionSwitcher.vue'
import SessionTile from './SessionTile.vue'
import SplitDivider from './SplitDivider.vue'
import StartSteps from './StartSteps.vue'
import StartTerminal from './StartTerminal.vue'
import SubagentList from './SubagentList.vue'
import TerminalPane from './TerminalPane.vue'

defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const explorer = useExplorerStore()
const t = useMessages()
const drawerLayout = matchMedia('(max-width: 760px)')
const narrow = ref(drawerLayout.matches)
const sidebarOpen = ref(false)
const drawerVisible = computed(() => narrow.value && sidebarOpen.value)
const sidebar = ref<HTMLElement>()
const sidebarToggle = ref<HTMLButtonElement>()
const content = ref<HTMLElement>()
const overview = ref<HTMLElement>()
const overviewHeading = ref<HTMLHeadingElement>()
let overviewFocus: HTMLElement | undefined
/** Zeigt statt des Rasters die archivierten oder die beendeten Sessions. */
const list = ref<'archive' | 'ended'>()
const activeSession = computed(() =>
  store.sessions?.find(({ id }) => id === terminals.activeId)
)
/** Die Stelle für das Terminal im Vollbild. */
const stage = ref<HTMLElement>()
/** Die Stelle für das Terminal in der zweiten Hälfte. */
const secondStage = ref<HTMLElement>()
const secondSessionShown = computed(() => terminals.secondTerminalId)
const secondSessionData = computed(() =>
  store.sessions?.find(({ id }) => id === terminals.secondSession?.id)
)

function targetOf(sessionId: string): HTMLElement | undefined {
  if (sessionId === terminals.activeId) return stage.value
  if (sessionId === secondSessionShown.value) return secondStage.value
  return terminals.tileSlots.get(sessionId)
}

// Auch beim Verlassen des Vollbilds: Ein gescheitertes Terminal ist dann weg,
// und die App versucht es einmal neu. Erst nach dem Zeichnen, sonst behielte
// Vue das alte Terminal ohne Prozess.
watch(
  [() => store.sessions, () => terminals.activeId],
  ([sessions]) => {
    if (sessions) terminals.syncWithSessions(sessions)
  },
  { immediate: true, flush: 'post' }
)

// Terminals hängen in der Reihenfolge des Rasters an (`attach-queue.ts`).
watch(() => (store.inRaster ?? []).map(({ id }) => id), (ids) => terminals.setTileOrder(ids), { immediate: true })

/** Ist der Hauptbereich geteilt, oder halbiert er sich schon beim Ziehen? */
const halved = computed(() => terminals.layout.primary !== 'full')
/** Wohin die erste Hälfte rückt und ob sie die aktive ist. */
const primaryClass = computed(() => ({
  half: halved.value,
  'at-left': terminals.layout.primary === 'left',
  'at-right': terminals.layout.primary === 'right',
  current: !!terminals.splitView.second && terminals.splitView.active === 'primary'
}))
const secondaryClass = computed(() => ({
  half: true,
  'at-left': terminals.layout.secondary === 'left',
  'at-right': terminals.layout.secondary === 'right',
  current: terminals.splitView.active === 'secondary'
}))
/** Anteil am Hauptbereich, neben- oder untereinander. */
function widthOf(side: 'full' | 'left' | 'right' | undefined): Record<string, string> {
  if (side === undefined || side === 'full') return {}
  return { '--main-share': `${terminals.shares[side]}%` }
}
const primaryStyle = computed(() => widthOf(terminals.layout.primary))
const secondaryStyle = computed(() => widthOf(terminals.layout.secondary))

/** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
const fullscreen = computed(
  () =>
    !!terminals.activeId ||
    !!terminals.readingId ||
    !!terminals.previewPath ||
    terminals.newSessionShown
)
const contextToolbar = fullscreen
/** Die erste Hälfte zeigt eine Session, auch die neue ohne ID. */
const primaryTerminal = computed(() => !!terminals.activeId || terminals.newSessionShown)
/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
function building(build: Build | undefined): Build | undefined {
  return build && !isComplete(build) ? build : undefined
}
const primaryBuild = computed(() => building(terminals.activeId
  ? terminals.builds.get(terminals.activeId)
  : terminals.newSessionShown ? terminals.newSession?.build : undefined))
const secondBuild = computed(() =>
  building(secondSessionShown.value ? terminals.builds.get(secondSessionShown.value) : undefined))

/**
 * Die Schritte blenden nur über dem Terminal ihrer eigenen Session aus. Wechselt
 * die Hälfte zu einer anderen Session, verschwinden sie sofort (T18). Die neue
 * Session, die ihre ID bekommt, bleibt dieselbe.
 */
function fadeOnlyWithin(sessionId: () => string | undefined): () => string {
  const fade = ref(true)
  let frame = 0
  watch(sessionId, (_now, before) => {
    if (before === undefined) return
    fade.value = false
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => (fade.value = true))
  }, { flush: 'pre' })
  return () => (fade.value ? 'steps' : 'steps-switch')
}
const primaryFade = fadeOnlyWithin(() => terminals.activeId)
const secondFade = fadeOnlyWithin(() => secondSessionShown.value)

/** Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer Bestätigung fragt. */
const startsInTerminal = computed(() => !terminals.activeId && terminals.newSessionShown &&
  !!terminals.newSession?.inTerminal && !terminals.newSession.failure)

/** „Erneut versuchen“ am gescheiterten Schritt: Start oder Verbinden. */
function retryPrimary(): void {
  if (terminals.activeId) terminals.retryAttach(terminals.activeId)
  else void terminals.retryNewSession()
}
const primarySessionId = computed(() => terminals.activeId ?? terminals.readingId)
const activeContextSessionId = computed(() =>
  terminals.primaryHasKeys ? primarySessionId.value : terminals.secondSession?.id
)
const otherHalfSessionId = computed(() => {
  if (!terminals.splitView.second) return undefined
  return terminals.primaryHasKeys ? terminals.secondSession?.id : primarySessionId.value
})

/** Aus der Suche: die Vorschau öffnen und die Datei im Baum zeigen. */
async function openFound(path: string): Promise<void> {
  terminals.closeSearch()
  terminals.showFile(path)
  explorer.reveal(path)
  closeSidebar()
  await focusFilePreview()
}

/** Die gemeinsame Leiste wechselt die aktive Hälfte. */
async function openById(sessionId: string): Promise<void> {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (!session) return
  const startedAt = performance.now()
  await terminals.switchSession(session)
  measureAfterPaint('minimap.sessions.switch', startedAt)
}

async function toggleSidebar(): Promise<void> {
  if (!narrow.value) return
  if (drawerVisible.value) return closeSidebar(true)
  sidebarOpen.value = true
  await nextTick()
  if (drawerVisible.value) sidebar.value?.focus()
}

function closeSidebar(restoreFocus = false): void {
  if (!drawerVisible.value) return
  sidebarOpen.value = false
  if (restoreFocus) sidebarToggle.value?.focus()
}

function updateDrawerLayout(event: MediaQueryListEvent): void {
  narrow.value = event.matches
  if (!event.matches) sidebarOpen.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || !drawerVisible.value) return
  if (document.querySelector('dialog:modal') || terminals.searchOpen || terminals.pickerOpen) return
  event.preventDefault()
  closeSidebar(true)
}

async function focusFilePreview(): Promise<void> {
  await nextTick()
  content.value?.querySelector<HTMLElement>(
    '.file-preview.current .body, .file-preview:not(.half) .body'
  )?.focus({ preventScroll: true })
}

function openFileFromDrawer(): void {
  if (!drawerVisible.value) return
  closeSidebar()
  void focusFilePreview()
}

function rememberOverviewFocus(event: FocusEvent): void {
  if (event.target instanceof HTMLElement) overviewFocus = event.target
}

async function showSessionList(kind: 'archive' | 'ended'): Promise<void> {
  list.value = kind
  await nextTick()
  if (list.value !== kind || fullscreen.value) return
  const heading = content.value?.querySelector<HTMLHeadingElement>(`.${kind} h1`)
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
}

async function backToGrid(): Promise<void> {
  list.value = undefined
  terminals.back()
  await nextTick()
  if (fullscreen.value || list.value || terminals.dialogOpen || drawerVisible.value) return
  if (overviewFocus && overview.value?.contains(overviewFocus) && !overviewFocus.matches(':disabled')) {
    overviewFocus.focus()
  } else overviewHeading.value?.focus({ preventScroll: true })
}

// Aus dem Vollbild führt „◀ Raster“ immer ins Raster, auch wenn es von außerhalb
// des Rasters kam, während das Archiv zu sehen war: aus einem anderen Fenster
// oder über Cmd+N.
watch(fullscreen, (shown) => {
  if (shown) list.value = undefined
})

// Der Dialog liegt über dem Raster.
watch(
  () => terminals.dialogOpen,
  (open) => {
    if (open) list.value = undefined
  }
)

/** Mit Alt öffnet sich der Dialog, sonst startet sofort eine Session. */
function newSessionClicked(event: MouseEvent): void {
  if (event.altKey) return terminals.openDialog()
  // Der Rahmen soll unter 100 ms stehen: in einer Aufzeichnung zu sehen.
  const clickedAt = performance.now()
  void terminals.startNewSession()
  measureAfterPaint('minimap.sessions.new-frame', clickedAt)
}

// Rückt eine Kachel oder ein Session-Schalter an eine neue Stelle, nimmt ihm der
// Umzug im Dokument den Fokus. Dieser Watcher läuft vor dem Zeichnen.
watch(
  () => store.inRaster,
  async () => {
    const focused = document.activeElement
    if (!(focused instanceof HTMLElement) || focused === document.body) return
    await nextTick()
    // Ohne Scrollen: Das Raster bleibt, wo es ist.
    if (document.activeElement === document.body) focused.focus({ preventScroll: true })
  }
)

// Im Template gibt es `window` nicht.
const { showStartPage } = api.app
const { choose: chooseEnvironment } = api.environments

// Bricht man ab oder lässt irgendwo sonst los, geht die Ansicht zurück ins
// Vollbild. Das Ende meldet der Browser an der Quelle; verschwindet sie, kommt es
// nicht an. Darum auch am Fenster, und zwar immer: Sonst bliebe das Ziehen hängen,
// solange keine Randzonen da sind.
const endFileDrag = (): void => terminals.fileDragEnded()
onMounted(() => {
  drawerLayout.addEventListener('change', updateDrawerLayout)
  window.addEventListener('dragend', endFileDrag)
  window.addEventListener('drop', endFileDrag)
  window.addEventListener('keydown', onKeydown, true)
})
onBeforeUnmount(() => {
  drawerLayout.removeEventListener('change', updateDrawerLayout)
  window.removeEventListener('dragend', endFileDrag)
  window.removeEventListener('drop', endFileDrag)
  window.removeEventListener('keydown', onKeydown, true)
})

onMounted(() => {
  terminals.follow()
  void store.follow()
})

/** Je Status die Zahl der Sessions. Ohne bekannten Stand fehlt sie. */
const counts = computed(() => {
  // Alle, auch archivierte: Auch ihr Status zeigt, dass die Abfrage gelang.
  const all = store.sessions
  // Ohne gelungene Abfrage fehlen bei allen Sessions Status und Ort. Den Ort
  // *App* kennt die App auch ohne Abfrage.
  const known =
    all &&
    (!all.length || all.some((s) => s.status || (s.location && s.location !== 'app')))
  // Die beendeten stehen hinter ihrem Button.
  return sessionStatuses.filter((status) => status !== 'ended').map((status) => ({
    status,
    count: known ? store.inRaster?.filter((session) => session.status === status).length : undefined
  }))
})
</script>

<template>
  <div class="environment">
    <header class="app-header">
      <button type="button" class="brand" :title="t.environment.view.startPage" @click="showStartPage()">
        <BrandLogo /> Minimap
      </button>
      <span class="environment-label" :title="environment.path">
        <AppIcon name="folder" /> <span>{{ environment.name }}</span>
      </span>
      <button
        ref="sidebarToggle"
        type="button"
        class="button quiet sidebar-toggle"
        :aria-label="t.environment.view.explorer"
        aria-controls="environment-explorer"
        :aria-expanded="drawerVisible"
        @click="toggleSidebar"
      >
        <AppIcon name="panel" />
      </button>
    </header>
    <button v-if="drawerVisible" class="sidebar-scrim" tabindex="-1" aria-hidden="true"
      type="button" @click="closeSidebar(true)"></button>
    <aside id="environment-explorer" ref="sidebar" class="explorer" :class="{ 'drawer-open': drawerVisible }"
      :aria-label="t.environment.view.explorer" tabindex="-1">
      <FileExplorer :environment-name="environment.name" @open-file="openFileFromDrawer">
        <template #folder-action>
          <button type="button" class="button quiet switch-folder" @click="chooseEnvironment()">
            <AppIcon name="folder" /> {{ t.environment.view.switchFolder }}
          </button>
        </template>
      </FileExplorer>
    </aside>
    <main class="workspace" :aria-label="t.environment.view.workspace" :inert="drawerVisible">
      <div v-if="contextToolbar" class="context-top" :inert="terminals.pickerOpen">
        <button type="button" class="button quiet back" :title="t.environment.view.backToGrid" @click="backToGrid">
          <AppIcon name="back" /> {{ t.environment.view.grid }}
        </button>
        <SessionSwitcher
          :sessions="store.inRaster ?? []"
          :active-id="activeContextSessionId"
          :other-half-id="otherHalfSessionId"
          @open="openById"
        />
      </div>
      <div ref="content" class="content" :class="{ 'with-toolbar': contextToolbar }">
      <!--
        Nur unsichtbar statt ausgeblendet: So behält das Raster seinen Stand,
        und die Kacheln samt Terminals behalten Platz und Größe.
      -->
      <div ref="overview" class="overview" :class="{ hidden: fullscreen || !!list }" @focusin="rememberOverviewFocus">
        <div class="top">
          <div class="overview-title">
            <h1 ref="overviewHeading" tabindex="-1">{{ t.environment.view.sessions }}</h1>
            <div class="list-buttons">
              <button
                type="button"
                class="button"
                :disabled="!store.ended?.length"
                @click="showSessionList('ended')"
              >
                <AppIcon name="history" /> {{ t.environment.view.ended(store.ended?.length ?? 0) }}
              </button>
              <button type="button" class="button" @click="showSessionList('archive')">
                <AppIcon name="archive" /> {{ t.environment.view.archive }}
              </button>
            </div>
          </div>
          <ul class="counts" :aria-label="t.environment.view.countsLabel">
            <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
              <span class="status-dot" aria-hidden="true"></span>
              <span><strong class="status-word">{{ count ?? '–' }}</strong> {{ statusWord(status) }}</span>
            </li>
          </ul>
        </div>
        <div class="raster">
          <div class="new-card">
            <button
              type="button"
              class="new-session"
              :title="t.environment.view.newSessionHint"
              @click="newSessionClicked"
            >
              <span class="new-icon"><AppIcon name="plus" /></span>
              {{ t.environment.common.newSession }}
            </button>
            <button type="button" class="button quiet new-options" @click="terminals.openDialog">
              {{ t.environment.view.withOptions }}
            </button>
          </div>
          <p v-if="store.failure" class="notice" role="alert">
            {{ t.environment.view.loadFailed(store.failure) }}
          </p>
          <LoadingNotice v-else-if="!store.sessions" :label="t.environment.view.loading" />
          <!-- Die neue Session steht sofort im Raster, noch ohne ID. -->
          <article
            v-if="terminals.newSession"
            class="starting-tile"
            :class="{ failed: terminals.newSession.failure }"
            @click="terminals.showStarting()"
          >
            <h2 class="title">
              <button type="button" class="open-starting" @click.stop="terminals.showStarting()">
                {{ terminals.newSession.request?.name || t.environment.common.newSession }}
              </button>
            </h2>
            <p class="facts"><span class="status-word">{{ t.environment.common.starting }}</span></p>
            <p class="step">{{ stepLine(terminals.newSession.build) }}</p>
          </article>
          <SessionTile
            v-for="session in store.inRaster"
            :key="session.id"
            :session="session"
            @open="terminals.openSession(session)"
          />
        </div>
      </div>
      <ArchiveList v-if="list === 'archive'" v-show="!fullscreen" @back="backToGrid" />
      <EndedList v-if="list === 'ended'" v-show="!fullscreen" @back="backToGrid" />
      <div
        class="fullscreen"
        :class="[{ hidden: !primaryTerminal }, primaryTerminal && primaryClass]"
        :style="primaryTerminal ? primaryStyle : undefined"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
      >
        <SessionHeader
          v-if="primaryTerminal"
          :session-id="terminals.activeId"
          :sessions="store.sessions ?? []"
        />
        <SubagentList v-if="primaryTerminal" row :subagents="activeSession?.subagents" />
        <div class="terminal-frame">
          <div ref="stage" class="stage"></div>
          <!-- Verlangt Claude Code eine Bestätigung, fragt es in diesem Terminal selbst. -->
          <StartTerminal
            v-if="startsInTerminal"
            :key="terminals.newSession!.requestId"
            :request-id="terminals.newSession!.requestId"
            @ready="terminals.startInTerminal"
          />
          <Transition :name="primaryFade()">
            <StartSteps
              v-if="primaryBuild && !startsInTerminal"
              :build="primaryBuild"
              :failure="terminals.activeId ? undefined : terminals.newSession?.failure"
              :takes-keys="!terminals.activeId"
              @retry="retryPrimary"
              @confirm="terminals.confirmNewSession"
              @key="(event) => terminals.typeAhead(event, terminals.activeId)"
            />
          </Transition>
        </div>
      </div>
      <ReadingView
        v-if="terminals.readingId"
        :session-id="terminals.readingId"
        :sessions="store.sessions ?? []"
        :class="primaryClass"
        :style="primaryStyle"
        :split="!!terminals.splitView.second"
        :active="terminals.primaryHasKeys"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @back="backToGrid"
        @close="terminals.closeHalf('primary')"
      />
      <FilePreview
        v-if="terminals.previewPath"
        :key="terminals.previewPath"
        :path="terminals.previewPath"
        :class="primaryClass"
        :style="primaryStyle"
        :split="!!terminals.splitView.second"
        :active="terminals.primaryHasKeys"
        shared-toolbar
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @back="backToGrid"
        @close="terminals.closeHalf('primary')"
      />
      <FilePreview
        v-if="terminals.secondPath"
        :key="`second:${terminals.secondPath}`"
        :path="terminals.secondPath"
        half="secondary"
        :class="secondaryClass"
        :style="secondaryStyle"
        split
        :active="!terminals.primaryHasKeys"
        shared-toolbar
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
        @back="backToGrid"
        @close="terminals.closeHalf('secondary')"
      />
      <div
        v-if="secondSessionShown"
        class="fullscreen second-half"
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
      >
        <SessionHeader
          :session-id="secondSessionShown"
          :sessions="store.sessions ?? []"
          half="secondary"
        />
        <SubagentList row :subagents="secondSessionData?.subagents" />
        <div class="terminal-frame">
          <div ref="secondStage" class="stage"></div>
          <Transition :name="secondFade()">
            <StartSteps
              v-if="secondBuild"
              :build="secondBuild"
              @retry="terminals.retryAttach(secondSessionShown!)"
              @key="(event) => terminals.typeAhead(event, secondSessionShown)"
            />
          </Transition>
        </div>
      </div>
      <ReadingView
        v-if="terminals.secondSession?.reading"
        :key="`second:${terminals.secondSession.id}`"
        :session-id="terminals.secondSession.id"
        :sessions="store.sessions ?? []"
        secondary
        split
        :active="!terminals.primaryHasKeys"
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
        @back="backToGrid"
        @close="terminals.closeHalf('secondary')"
      />
      <SplitDivider v-if="terminals.splitView.second" />
      <EdgeDropZones v-if="terminals.zonesShown" />
      <SessionPicker v-if="terminals.pickerOpen" :sessions="store.inRaster ?? []" />
      <NewSessionDialog
        v-if="terminals.dialogOpen"
        @cancel="terminals.closeDialog"
        @start="terminals.submitDialog"
      />
      <RenameDialog
        v-if="terminals.renameId"
        :key="terminals.renameId"
        :session-id="terminals.renameId"
        :sessions="store.sessions ?? []"
        @close="terminals.closeRename"
      />
      <StopQuestionDialog
        v-if="terminals.stopQuestion"
        :key="terminals.stopQuestion.requestId"
        :question="terminals.stopQuestion"
        @answer="terminals.answerStop"
      />
      <FileSearch
        v-if="terminals.searchOpen"
        @close="terminals.closeSearch"
        @open="openFound"
      />
      <!-- Hier entstehen die Terminals und warten, solange sie keinen Platz haben. -->
      <div class="parking" inert>
        <TerminalPane
          v-for="id in terminals.openIds"
          :key="`${id}#${terminals.attempts.get(id) ?? 0}`"
          :session-id="id"
          :fullscreen="id === terminals.activeId || id === secondSessionShown"
          :target="targetOf(id)"
        />
      </div>
      </div>
    </main>
    <footer class="statusbar"><AppIcon name="folder" /> <span :title="environment.path">{{ environment.path }}</span></footer>
    <aside v-if="terminals.pendingStops.size || terminals.stopNotice" class="operation-stack" :aria-label="t.environment.view.operations">
      <section v-for="[id, pending] in terminals.pendingStops" :key="id" class="operation">
        <strong>{{ pending.title }}</strong>
        <LoadingNotice :label="stopPhaseLabel(pending.phase)" />
      </section>
      <section v-if="terminals.stopNotice" class="operation" role="status">
        <strong>{{ terminals.stopNotice.title }}</strong>
        <p>{{ terminals.stopNotice.success ? t.environment.view.stopped : t.environment.view.stopFailed }}</p>
      </section>
    </aside>
  </div>
</template>

<style scoped>
.environment {
  position: relative;
  display: grid;
  grid-template-columns: 252px minmax(0, 1fr);
  grid-template-rows: 53px minmax(0, 1fr) 30px;
  grid-template-areas: 'header header' 'explorer workspace' 'status status';
  height: 100vh;
}

.app-header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 18px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 0;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: 4px;
  font-size: 15px;
  font-weight: 720;
  letter-spacing: -.025em;
  cursor: pointer;
}

.brand:hover {
  color: var(--accent);
}

.brand .brand-logo {
  width: 24px;
  height: 24px;
  flex: none;
}

.environment-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding-left: 18px;
  border-left: 1px solid var(--line);
  color: var(--muted);
  font-size: 12px;
}

.environment-label span,
.statusbar span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar-toggle,
.sidebar-scrim {
  display: none;
}

.explorer {
  grid-area: explorer;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
}

.switch-folder {
  min-height: 30px;
  padding: 4px 8px;
  font-size: 12px;
}

.workspace {
  --workspace-toolbar-height: 48px;
  grid-area: workspace;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
}

.context-top {
  position: relative;
  z-index: 25;
  display: flex;
  flex: 0 0 var(--workspace-toolbar-height);
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  padding: 6px 14px;
  border-bottom: 1px solid var(--line);
}

.context-top .back {
  padding-inline: 8px;
}

.statusbar {
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 15px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 11px;
}

.operation-stack {
  position: absolute;
  right: 12px;
  bottom: 42px;
  z-index: 24;
  display: grid;
  gap: 6px;
  width: min(340px, calc(100vw - 24px));
  pointer-events: none;
}

.operation {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow-wrap: anywhere;
}

.operation p {
  margin: 0;
  color: var(--muted);
}

.statusbar .ui-icon {
  width: 13px;
  height: 13px;
}

.content {
  --header-height: 62px;
  --subagent-row-height: 28px;
  --preview-toolbar-reserve: var(--workspace-toolbar-height);
  /* Rand des Rahmens (2 × 8px), Linie (2 × 1px) und Innenabstand (2 × 12px). */
  --terminal-frame-inset: 42px;
  flex: 1;
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  /* Daraus berechnen die Terminals ihre Größe. */
  container-type: size;
}

.content.with-toolbar {
  --preview-toolbar-reserve: 0px;
}

/* Alle Ansichten liegen übereinander. */
.content > :not(.parking) {
  grid-area: 1 / 1;
}

.overview,
.fullscreen {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.overview {
  --overview-padding: clamp(22px, 3.2cqw, 48px);
  overflow: auto;
}

.overview.hidden {
  --status-motion: paused;
}

/*
 * Geteilt oder beim Ziehen halbiert: Jede Hälfte nimmt ihren Anteil der Breite,
 * die erste an dem Rand, der der freien Hälfte gegenüberliegt. Den Anteil setzt
 * `widthOf` als `--main-share`.
 */
.half {
  width: var(--main-share);
}

.at-left {
  justify-self: start;
}

.at-right {
  justify-self: end;
}

/* Nur wenn geteilt ist: Genau eine Hälfte ist aktiv. */
.current {
  box-shadow: inset 0 2px #8daeee;
}

.hidden,
.parking {
  visibility: hidden;
}

.parking {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
}

.terminal-frame {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  margin: 8px;
  border: 1px solid var(--line);
  border-radius: 4px;
  overflow: hidden;
}

.terminal-frame:focus-within {
  border-color: #667995;
}

.terminal-frame:has(.drop-ready) {
  outline: 2px solid var(--accent);
}

.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}

/* Die Schritte liegen über dem Terminal und blenden aus, sobald sein Bild steht. */
.terminal-frame > .start-steps {
  grid-area: 1 / 1;
}

.steps-leave-active {
  transition: opacity 120ms ease-out;
}

.steps-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .steps-leave-active {
    transition: none;
  }
}

/* Wie die Kachel einer Session (SessionTile.vue), bis die neue eine ID hat. */
.starting-tile {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
}

.starting-tile:hover,
.starting-tile:has(.open-starting:focus-visible) {
  border-color: var(--accent);
}

.starting-tile .title {
  margin: 0;
  font-size: 15px;
  font-weight: 670;
}

.open-starting {
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  outline: 0;
  cursor: pointer;
}

.starting-tile .facts,
.starting-tile .step {
  margin: 0;
  color: var(--muted);
  font-size: 11.5px;
}

.starting-tile .step {
  flex: 1;
  min-height: 74px;
  padding: 9px 10px;
  font-family: var(--mono);
  background: var(--base);
  border-radius: 7px;
}

.starting-tile.failed .step {
  color: var(--red);
}

.top,
.raster {
  box-sizing: border-box;
  width: 100%;
  max-width: 1480px;
  margin-inline: auto;
  padding-inline: var(--overview-padding);
}

.top {
  padding-top: 32px;
}

.overview-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin-bottom: 17px;
}

.overview-title h1 {
  margin: 0;
  font-size: 29px;
  font-weight: 690;
  letter-spacing: -.035em;
  line-height: 1.2;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 17px;
  margin: 0 0 20px;
  padding: 0 0 17px;
  border-bottom: 1px solid var(--line);
  list-style: none;
  color: var(--muted);
  font-size: 12px;
}

.counts li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}

.counts strong {
  font-variant-numeric: tabular-nums;
}

.list-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.raster {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(205px, auto);
  align-content: start;
  gap: 14px;
  padding-bottom: 36px;
}

.notice {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.new-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 178px;
  border: 1px dashed #46546a;
  border-radius: 12px;
  background: #151b24;
}

.new-session {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  color: var(--text);
  background: transparent;
  border: 0;
  font-size: 15px;
  font-weight: 670;
  cursor: pointer;
}

.new-session::after {
  position: absolute;
  inset: 0;
  border-radius: 12px;
  content: '';
}

.new-session:focus-visible {
  outline: 0;
}

.new-session:focus-visible::after {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.new-card:hover {
  border-color: #7a92bc;
  background: #1a2331;
}

.new-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: var(--accent);
  background: #263650;
}

.new-options {
  position: relative;
  min-height: 26px;
  padding: 3px 8px;
  margin-top: -12px;
  font-size: 12px;
}

@media (max-width: 1000px) {
  .environment { grid-template-columns: 218px minmax(0, 1fr); }
}

@media (max-width: 760px) {
  .environment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'header' 'workspace' 'status';
  }

  .app-header {
    gap: 11px;
    padding-inline: 12px;
  }

  .environment-label { padding-left: 11px; }

  .sidebar-toggle {
    display: inline-flex;
    flex: none;
    margin-left: auto;
    padding-inline: 8px;
  }

  .explorer,
  .sidebar-scrim {
    position: absolute;
    inset: 53px 0 30px;
    z-index: 40;
  }

  .sidebar-scrim {
    display: block;
    background: #080a0e80;
    border: 0;
  }

  .explorer {
    display: none;
    right: auto;
    width: min(270px, 86vw);
    z-index: 41;
  }

  .explorer.drawer-open { display: flex; }

  .top { padding-top: 24px; }
}

@container (max-width: 560px) {
  .overview { --overview-padding: 14px; }
  .raster { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; }
  .new-card { min-height: 116px; }
  .context-top { padding-inline: 9px; }
}

@media (max-width: 560px) {
  .half { width: auto; height: var(--main-share); justify-self: stretch; }
  .at-left { align-self: start; }
  .at-right { align-self: end; }
}
</style>
