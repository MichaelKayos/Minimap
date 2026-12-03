<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Environment } from '../../../shared/environment'
import { sessionStatuses } from '../../../shared/session'
import { statusClass, statusLabels } from '../status'
import { useExplorerStore } from '../stores/explorer'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import ReadingView from './ReadingView.vue'
import ArchiveList from './ArchiveList.vue'
import EndedList from './EndedList.vue'
import EdgeDropZones from './EdgeDropZones.vue'
import FileExplorer from './FileExplorer.vue'
import FilePreview from './FilePreview.vue'
import FileSearch from './FileSearch.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import NewSessionView from './NewSessionView.vue'
import RenameDialog from './RenameDialog.vue'
import SessionHeader from './SessionHeader.vue'
import SessionPicker from './SessionPicker.vue'
import SessionTile from './SessionTile.vue'
import SplitDivider from './SplitDivider.vue'
import SubagentList from './SubagentList.vue'
import TerminalPane from './TerminalPane.vue'

defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const explorer = useExplorerStore()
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
/** So breit wie der Teiler es will, als `--main-width` für die Hälfte und ihr Terminal. */
function widthOf(side: 'full' | 'left' | 'right' | undefined): Record<string, string> {
  if (side === undefined || side === 'full') return {}
  return { '--main-width': `${terminals.shares[side]}cqw` }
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

/** Aus der Suche: die Vorschau öffnen und die Datei im Baum zeigen. */
function openFound(path: string): void {
  terminals.closeSearch()
  terminals.showFile(path)
  explorer.reveal(path)
}

/** Für die Wechsel-Kästchen, die nur die ID kennen. */
function openById(sessionId: string): void {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (session) terminals.openSession(session)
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
  if (event.altKey) terminals.openDialog()
  else void terminals.startNewSession()
}

// Rückt eine Kachel oder ein Wechsel-Kästchen an eine neue Stelle, nimmt ihm der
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
const { chooseEnvironment } = window.minimap

// Bricht man ab oder lässt irgendwo sonst los, geht die Ansicht zurück ins
// Vollbild. Das Ende meldet der Browser an der Quelle; verschwindet sie, kommt es
// nicht an. Darum auch am Fenster, und zwar immer: Sonst bliebe das Ziehen hängen,
// solange keine Randzonen da sind.
const endFileDrag = (): void => terminals.fileDragEnded()
onMounted(() => {
  window.addEventListener('dragend', endFileDrag)
  window.addEventListener('drop', endFileDrag)
})
onBeforeUnmount(() => {
  window.removeEventListener('dragend', endFileDrag)
  window.removeEventListener('drop', endFileDrag)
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
    <aside class="explorer" aria-label="Explorer">
      <button type="button" class="button switch-folder" @click="chooseEnvironment()">
        Ordner wechseln
      </button>
      <FileExplorer :environment-name="environment.name" />
    </aside>
    <main class="content">
      <!--
        Nur unsichtbar statt ausgeblendet: So behält das Raster seinen Stand,
        und die Kacheln samt Terminals behalten Platz und Größe.
      -->
      <div class="overview" :class="{ hidden: fullscreen || !!list }">
        <div class="top">
          <ul class="counts" aria-label="Sessions je Status">
            <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
              <span class="status-word">{{ count ?? '–' }} {{ statusLabels[status] }}</span>
            </li>
          </ul>
          <div class="list-buttons">
            <button
              type="button"
              class="button"
              :disabled="!store.ended?.length"
              @click="list = 'ended'"
            >
              Beendet ({{ store.ended?.length ?? 0 }})
            </button>
            <button type="button" class="button" @click="list = 'archive'">Archiv</button>
          </div>
        </div>
        <div class="raster">
          <!-- Vorne, damit man nicht erst hinscrollen muss. -->
          <button
            type="button"
            class="tile new-session"
            title="Mit Alt+Klick erst die Optionen wählen"
            @click="newSessionClicked"
          >
            ＋ Neue Session
          </button>
          <p v-if="store.failure" class="notice">
            Die Sessions ließen sich nicht laden: {{ store.failure }}
          </p>
          <p v-else-if="!store.sessions" class="notice">Sessions werden geladen …</p>
          <SessionTile
            v-for="session in store.inRaster"
            :key="session.id"
            :session="session"
            @open="terminals.openSession(session)"
          />
        </div>
      </div>
      <ArchiveList v-if="list === 'archive'" v-show="!fullscreen" @back="list = undefined" />
      <EndedList v-if="list === 'ended'" v-show="!fullscreen" @back="list = undefined" />
      <div
        class="fullscreen"
        :class="[{ hidden: !terminals.activeId }, terminals.activeId && primaryClass]"
        :style="terminals.activeId ? primaryStyle : undefined"
        @pointerdown.capture="terminals.activateHalf('primary')"
      >
        <SessionHeader
          v-if="terminals.activeId"
          :session-id="terminals.activeId"
          :sessions="store.sessions ?? []"
          :raster="store.inRaster ?? []"
          @back="terminals.back"
          @open="openById"
        />
        <SubagentList v-if="terminals.activeId" row :subagents="activeSession?.subagents" />
        <div ref="stage" class="stage"></div>
      </div>
      <ReadingView
        v-if="terminals.readingId"
        :session-id="terminals.readingId"
        :sessions="store.sessions ?? []"
        @back="terminals.back"
      />
      <FilePreview
        v-if="terminals.previewPath"
        :key="terminals.previewPath"
        :path="terminals.previewPath"
        :class="primaryClass"
        :style="primaryStyle"
        :split="!!terminals.splitView.second"
        :active="terminals.primaryHasKeys"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @back="terminals.back"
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
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @back="terminals.back"
        @close="terminals.closeHalf('secondary')"
      />
      <div
        v-if="secondSessionShown"
        class="fullscreen second-half"
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
      >
        <SessionHeader
          :session-id="secondSessionShown"
          :sessions="store.sessions ?? []"
          :raster="store.inRaster ?? []"
          half="secondary"
          @back="terminals.back"
          @open="openById"
        />
        <SubagentList row :subagents="secondSessionData?.subagents" />
        <div ref="secondStage" class="stage"></div>
      </div>
      <ReadingView
        v-if="terminals.secondSession?.reading"
        :key="`second:${terminals.secondSession.id}`"
        :session-id="terminals.secondSession.id"
        :sessions="store.sessions ?? []"
        secondary
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @back="terminals.back"
        @close="terminals.closeHalf('secondary')"
      />
      <SplitDivider v-if="terminals.splitView.second" />
      <EdgeDropZones v-if="terminals.zonesShown" />
      <SessionPicker v-if="terminals.pickerOpen" :sessions="store.inRaster ?? []" />
      <NewSessionView
        v-if="terminals.newSession && terminals.newSessionShown"
        :failure="terminals.newSession.failure"
        @back="terminals.back"
        @retry="terminals.retryNewSession"
      />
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
      <FileSearch
        v-if="terminals.searchOpen"
        @close="terminals.closeSearch"
        @open="openFound"
      />
      <!-- Hier entstehen die Terminals und warten, solange sie keinen Platz haben. -->
      <div class="parking" inert>
        <TerminalPane
          v-for="id in terminals.openIds"
          :key="id"
          :session-id="id"
          :fullscreen="id === terminals.activeId || id === secondSessionShown"
          :target="targetOf(id)"
        />
      </div>
    </main>
  </div>
</template>

<style scoped>
.environment {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  height: 100vh;
}

.explorer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: #252526;
  border-right: 1px solid #3c3c3c;
}

.switch-folder {
  flex-shrink: 0;
  margin: 8px 12px 0;
}

.content {
  --header-height: 52px;
  --subagent-row-height: 28px;
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  /* Daraus berechnen die Terminals ihre Größe. */
  container-type: size;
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

/*
 * Geteilt oder beim Ziehen halbiert: Jede Hälfte nimmt ihren Anteil der Breite,
 * die erste an dem Rand, der der freien Hälfte gegenüberliegt. Den Anteil setzt
 * `widthOf` als `--main-width`; daraus rechnen auch die Terminals ihre Breite.
 */
.half {
  width: var(--main-width);
}

.at-left {
  justify-self: start;
}

.at-right {
  justify-self: end;
}

/* Nur wenn geteilt ist: Genau eine Hälfte ist aktiv. */
.current {
  outline: 2px solid #264f78;
  outline-offset: -2px;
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

.stage {
  position: relative;
  flex: 1;
  min-height: 0;
}

.top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 16px 0;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.list-buttons {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.raster {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  grid-auto-rows: 340px;
  align-content: start;
  gap: 12px;
  padding: 16px;
  overflow: auto;
}

.notice {
  margin: 0;
  color: #9d9d9d;
  overflow-wrap: anywhere;
}

.new-session {
  font: inherit;
  color: #9d9d9d;
  background: none;
  border: 1px dashed #5a5a5a;
  border-radius: 6px;
  cursor: pointer;
}

.new-session:hover {
  color: #cccccc;
  border-color: #8a8a8a;
}
</style>
