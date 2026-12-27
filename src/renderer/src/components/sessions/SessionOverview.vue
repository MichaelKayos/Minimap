<script setup lang="ts">
/**
 * Die Übersicht der Umgebung (aus EnvironmentView.vue, app-rahmen/51): Zähler mit
 * Filter, das Raster mit „Neue Session“ und den Kacheln und der Fokus darin. Hinter
 * Vollbild und Seiten bleibt sie stehen, nur unsichtbar: So behält das Raster seinen
 * Stand, und die Kacheln samt Terminals behalten Platz und Größe. In der Ansicht eines
 * Worktrees oder des Hauptordners zeigt dasselbe Raster nur deren Sessions
 * (worktree-management/09, Q28, Q29), gleich unter dem Kopf, „braucht dich“ zuerst,
 * darunter seine Abschnitte zum Zuklappen (29); Kopf und Abschnitte bringt die Kern-Erweiterung Worktrees
 * (`worktree-view`, erweiterungen/08 und 26).
 */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useShowAlone } from '../../composables/use-show-alone'
import { useOverviewFocus } from '../../composables/use-overview-focus'
import { useOverviewRaster } from '../../composables/use-overview-raster'
import { newSessionWorktreeOf } from '../../composables/use-quick-start-here'
import { hasId, tileAction, type RasterTile } from '../../sessions/raster-tiles'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useNewSessionStore } from '../../stores/new-session'
import { useCapabilitiesStore } from '../../stores/capabilities'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionsStore } from '../../stores/sessions'
import { useSettingsStore } from '../../stores/settings'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { useWorktreesStore } from '../../stores/worktrees'
import NewSessionPlace from './NewSessionPlace.vue'
import RasterTop from './RasterTop.vue'
import SessionTile from './SessionTile.vue'
import SessionOverviewTable from './SessionOverviewTable.vue'
import TerminalOverviewTable from './TerminalOverviewTable.vue'
import ShellTile from '../terminal/ShellTile.vue'
import OverviewFilterRow from './OverviewFilterRow.vue'
import UnreadAccounts from './UnreadAccounts.vue'
import { useSessionFilters } from '../../stores/session-filters'
import type { SessionId } from '../../../../shared/brands'

const slots = usePluginSlotsStore()
const capabilities = useCapabilitiesStore()
/** Kopf und Teil unter dem Raster in der Ansicht eines Worktrees (`worktree-view`, erweiterungen/26). */
const worktreeView = computed(() => capabilities.get('worktree-view'))
const props = defineProps<{ hidden: boolean; environmentPath: string }>()
const emit = defineEmits<{
  /** Die Stelle einer Kachel für das Terminal ihrer Session (`SessionTile.vue`). */
  slot: [sessionId: SessionId, element: HTMLElement | undefined]
  /** Die Stelle einer Shell-Kachel für ihr Terminal (`ShellTile.vue`, terminal/42). */
  shellSlot: [shellId: string, element: HTMLElement | undefined]
}>()

const store = useSessionsStore()
const settings = useSettingsStore()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const newSessions = useNewSessionStore()
const mainView = useViewStore()
const worktrees = useWorktreesStore()
const { openSession, openSessionInNewTab } = useShowAlone()
const overview = ref<HTMLElement>()
const rasterTop = useTemplateRef('rasterTop')

// Terminals hängen in der Reihenfolge des Rasters an (`attach-queue.ts`).
watch(
  () => (store.inRaster ?? []).map(({ id }) => id),
  (ids) => terminals.setTileOrder(ids),
  { immediate: true }
)

const filters = useSessionFilters()
const {
  tiles,
  places,
  worktreeShown,
  tableMode,
  statusFilter,
  tileHidden,
  onlyCard,
  showFilterRow,
  noticeEmpty,
  endedInWorktree,
  counts,
  showCounts,
  visibleTiles,
  visibleShells,
  visibleShellIds,
  emptyFilter,
  showAttention
} = useOverviewRaster({
  inRaster: () => store.inRaster,
  sessions: () => store.sessions,
  ended: () => store.ended,
  failed: () => !!store.failure,
  newSession: () => terminals.newSession,
  builds: () => terminals.builds,
  shells: () => shells.shells,
  worktree: () => mainView.overviewWorktree,
  roots: () => worktrees.worktrees.map((one) => one.path),
  platform: pathPlatformFor(api.host.id),
  table: () => settings.values.sessionsLayout === 'table',
  filters
})

const { focusLayout, moveInRaster, rememberOverviewFocus, restoreFocus, showAll, clearFilterOnEscape } =
  useOverviewFocus({
    overview,
    focusHeading: () => rasterTop.value?.focusHeading(),
    tableMode,
    inRaster: () => store.inRaster,
    statusFilter: () => statusFilter.value,
    clearStatus: () => filters.clearStatus()
  })

/** Wo „Neue Session“ startet: im gezeigten Worktree, `NO_WORKTREE` im Hauptordner (Q29), leer im ganzen Raster. */
const newSessionWorktree = computed(() => newSessionWorktreeOf(worktreeShown.value))
// Wird der gezeigte Worktree aufgeräumt oder taugt Git nicht mehr, bleibt das ganze Raster.
// Hinter einem Overlay wartet das, bis die Ansicht wieder zu sehen ist.
watch([() => worktrees.worktrees, () => worktreeShown.value?.path, () => props.hidden], ([now, path, hidden]) => {
  if (!hidden && path && worktrees.support !== undefined && !now.some((one) => one.path === path)) {
    void mainView.navigate({ type: 'grid' })
  }
})

/** Mod+Klick und Mittelklick auf eine Kachel: ein neuer Tab (app-rahmen/92); die neue Session beim Start nicht. */
function openTile(tile: RasterTile, newTab = false): void {
  if (!hasId(tile.session)) newSessions.showStarting()
  else if (newTab && tileAction(tile) !== 'show') void openSessionInNewTab(tile.session)
  else void openSession(tile.session, tileAction(tile) === 'show')
}

/** Hinweise der Erweiterungen über dem Raster, solange es sie zeigt (die Inbox: was dich braucht, erweiterungen/08). */
const attentionItems = computed(() => (showAttention.value ? slots.sessionOverviewItems : []))
defineExpose({
  restoreFocus,
  /** Die Sessions der Kacheln in der Reihenfolge des Rasters, für „Gehe zu“. */
  tileSessions: () => tiles.value.flatMap(({ session }) => (hasId(session) ? [session] : []))
})
</script>

<template>
  <div
    ref="overview"
    class="overview"
    :class="{ hidden }"
    @focusin="rememberOverviewFocus"
    @keydown="clearFilterOnEscape"
  >
    <RasterTop
      ref="rasterTop"
      :worktree="worktreeShown"
      :environment-path="environmentPath"
      :table-mode="tableMode"
      :counts="counts"
      :show-counts="showCounts"
      :status-filter="statusFilter"
      @list="(kind) => mainView.navigate({ type: 'page', kind })"
      @toggle="filters.pickStatus"
      @show-all="showAll"
    />
    <OverviewFilterRow v-if="showFilterRow" :without-grouping="!!worktreeShown" @cleared="rasterTop?.focusHeading()" />
    <UnreadAccounts />
    <component :is="item" v-for="(item, index) in attentionItems" :key="index" />
    <div class="raster" :class="{ empty: onlyCard, 'table-mode': tableMode }" @keydown="moveInRaster">
      <!-- Die neue Session steht sofort im Raster, dort, wo sie nach dem Start steht (T16). -->
      <template v-for="{ key, tile } in places" :key="key">
        <SessionTile
          v-if="tile"
          :class="{ 'filtered-out': tableMode || tileHidden(tile.session) }"
          :session="tile.session"
          :without-worktree="!!worktreeShown"
          :provisional="tile.provisional"
          @open="(newTab) => openTile(tile, newTab)"
          @slot="(id, slot) => emit('slot', id, slot)"
        />
        <NewSessionPlace
          v-else
          :worktree="newSessionWorktree"
          :compact="tableMode"
          :empty="noticeEmpty"
          :no-match="emptyFilter"
          @cleared="rasterTop?.focusHeading()"
        />
      </template>
      <!-- Die Shells als eigener Block hinter allen Sessions, nach Erstellung; kein Status, also kein Filter (terminal/42). -->
      <ShellTile
        v-for="shell in shells.shells"
        :key="`shell:${shell.id}`"
        :class="{ 'filtered-out': tableMode || !visibleShellIds.has(shell.id) }"
        :shell="shell"
        @slot="(id, slot) => emit('shellSlot', id, slot)"
      />
    </div>
    <SessionOverviewTable v-if="tableMode && visibleTiles.length" :tiles="visibleTiles" @open="openTile" />
    <TerminalOverviewTable
      v-if="tableMode && visibleShells.length"
      :terminals="visibleShells"
      @focus-layout="focusLayout"
    />
    <!-- Darunter in der Ansicht eines Worktrees, was die Erweiterung Worktrees zeigt (erweiterungen/08). -->
    <component
      :is="worktreeView.below"
      v-if="worktreeShown && worktreeView"
      :path="worktreeShown.path"
      :environment-path="environmentPath"
      :hidden="hidden"
      :ended="endedInWorktree"
      @open="openSession"
    />
  </div>
</template>

<style scoped>
.overview {
  --overview-padding: var(--page-inline);
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  /* Kommt oder geht die Scrollleiste, etwa mit einem Filter, bleibt das Raster stehen (F27). */
  scrollbar-gutter: stable;
}

.overview.hidden {
  --status-motion: paused;
  visibility: hidden;
}

/* Breite und Abstände teilt das Raster mit dem Kopf (OverviewTop.vue). */
.raster {
  box-sizing: border-box;
  width: 100%;
  padding-inline: var(--overview-padding);
}

/* Nur unsichtbar: Die Kachel bleibt im Raster, ihr Terminal angehängt. */
.raster > .filtered-out {
  display: none;
}

/*
 * So viele Spalten, wie Platz ist (U6). 428 px: Mit dem Maßstab der
 * Vorschau (TerminalPane.vue) zeigt eine Kachel 80 Spalten des Terminals
 * (80 × Zellbreite × Maßstab aus terminal-look.ts + Ränder), und bei 1244 × 800 bleiben es mit Ribbon und
 * offener Seitenleiste zwei Spalten (bis app-rahmen/65 bei 1200 × 800).
 */
.raster {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(428px, 100%), 1fr));
  /* Alle Zeilen so hoch wie die höchste Kachel: Die Karte „Neue Session“ gibt die erste vor, die anderen folgen. */
  grid-auto-rows: minmax(240px, 1fr);
  align-content: start;
  gap: 14px;
  padding-bottom: 36px;
}

/* Noch keine Sessions: eine Spalte, die Karte so breit wie eine Kachel und nur so hoch wie nötig, der Hinweis darunter. */
.raster.empty {
  grid-template-columns: minmax(0, 428px);
  grid-auto-rows: auto;
}

.raster.table-mode {
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: auto;
  gap: 8px;
  padding-bottom: 12px;
}

@container (max-width: 560px) {
  .overview {
    --overview-padding: 14px;
  }
  .raster {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: auto;
  }
}
</style>
