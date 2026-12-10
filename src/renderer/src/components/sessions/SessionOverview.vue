<script setup lang="ts">
/**
 * Die Übersicht der Umgebung (aus EnvironmentView.vue, app-rahmen/51): Zähler mit
 * Filter, das Raster mit „Neue Session“ und den Kacheln und der Fokus darin. Hinter
 * Vollbild und Seiten bleibt sie stehen, nur unsichtbar: So behält das Raster seinen
 * Stand, und die Kacheln samt Terminals behalten Platz und Größe.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useStatusFilter } from '../../composables/use-status-filter'
import { gridKeyOf, nextTile } from '../../sessions/grid-navigation'
import { hasId, rasterTiles, tileAction, type RasterTile } from '../../sessions/raster-tiles'
import { clearsFilterOn, countsShown, statusCounts } from '../../sessions/status-filter'
import { useNewSessionStore } from '../../stores/new-session'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import NewSessionCard from './NewSessionCard.vue'
import OverviewTop from './OverviewTop.vue'
import RasterNotice from '../frame/RasterNotice.vue'
import SessionTile from './SessionTile.vue'
import ShellTile from '../terminal/ShellTile.vue'
import type { SessionId } from '../../../../shared/brands'

defineProps<{ hidden: boolean }>()
const emit = defineEmits<{
  /** „Anordnung öffnen“ (app-rahmen/43): Die Umgebung setzt den Fokus in ihr Feld. */
  openLayout: []
  /** Die Stelle einer Kachel für das Terminal ihrer Session (`SessionTile.vue`). */
  slot: [sessionId: SessionId, element: HTMLElement | undefined]
  /** Die Stelle einer Shell-Kachel für ihr Terminal (`ShellTile.vue`, terminal/42). */
  shellSlot: [shellId: string, element: HTMLElement | undefined]
}>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const newSessions = useNewSessionStore()
const mainView = useViewStore()
const overview = ref<HTMLElement>()
const overviewTop = useTemplateRef('overviewTop')
let overviewFocus: HTMLElement | undefined

// Terminals hängen in der Reihenfolge des Rasters an (`attach-queue.ts`).
watch(
  () => (store.inRaster ?? []).map(({ id }) => id),
  (ids) => terminals.setTileOrder(ids),
  { immediate: true }
)

/** Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz. */
const tiles = computed(() =>
  store.inRaster === undefined
    ? []
    : rasterTiles({
        sessions: store.inRaster,
        all: store.sessions ?? [],
        newSession: terminals.newSession,
        builds: terminals.builds
      })
)

/** Was im Raster den Fokus trägt: „Neue Session“ und je sichtbare Kachel ihr Titel. */
const tileTargets = '.new-session, .raster > article:not(.filtered-out) .open-session'

/** Pfeiltasten, Pos1 und Ende führen von Kachel zu Kachel, in der Lage des Rasters. */
function moveInRaster(event: KeyboardEvent): void {
  const key = gridKeyOf(event)
  if (!key) return
  const targets = [...(overview.value?.querySelectorAll<HTMLElement>(tileTargets) ?? [])]
  const from = targets.findIndex((target) => target === event.target)
  if (from < 0) return
  // Die Lage der Karte, nicht die des Knopfs darin: So liegen Kacheln einer Zeile gleich hoch.
  const boxes = targets.map((target) => (target.closest('article, .new-card') ?? target).getBoundingClientRect())
  const to = nextTile(boxes, from, key)
  event.preventDefault()
  if (to !== undefined) targets[to]?.focus()
}

function openTile(tile: RasterTile): void {
  if (!hasId(tile.session)) newSessions.showStarting()
  else if (tileAction(tile) === 'show') terminals.show(tile.session.id)
  else void terminals.openSession(tile.session)
}

function rememberOverviewFocus(event: FocusEvent): void {
  if (event.target instanceof HTMLElement) overviewFocus = event.target
}

/** Zurück im Raster: der Fokus dorthin, wo er zuletzt war, sonst auf die Überschrift. */
function restoreFocus(): void {
  if (overviewFocus && overview.value?.contains(overviewFocus) && !overviewFocus.matches(':disabled')) {
    overviewFocus.focus()
  } else overviewTop.value?.focusHeading()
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

/** Je Status die Zahl der Sessions; ohne bekannten Stand fehlt sie (`status-filter.ts`). */
const counts = computed(() => statusCounts(store.sessions, store.inRaster))
const showCounts = computed(() => countsShown(store.inRaster, counts.value))
/** Die Zähler filtern das Raster, je Fenster (U6). */
const {
  filter: statusFilter,
  toggle: toggleFilter,
  clear: clearFilter,
  filteredOut
} = useStatusFilter(() => counts.value)
/** „Alle zeigen“ hebt den Filter auf; der Fokus geht an den Zähler, der ihn gesetzt hatte (F14). */
async function showAll(): Promise<void> {
  const status = clearFilter()
  await nextTick()
  overview.value?.querySelector<HTMLElement>(`.counts .status-${status} .count-filter`)?.focus()
}
/** Esc im Raster hebt einen Filter auf (F14). Ohne Filter geht Esc weiter. */
function clearFilterOnEscape(event: KeyboardEvent): void {
  if (!clearsFilterOn(event, statusFilter.value)) return
  event.preventDefault()
  void showAll()
}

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
    <OverviewTop
      ref="overviewTop"
      :counts="counts"
      :show-counts="showCounts"
      :status-filter="statusFilter"
      @list="(kind) => mainView.navigate({ type: 'page', kind })"
      @open-layout="emit('openLayout')"
      @toggle="toggleFilter"
      @show-all="showAll"
    />
    <div
      class="raster"
      :class="{ empty: store.sessions && !tiles.length && !shells.shells.length }"
      @keydown="moveInRaster"
    >
      <NewSessionCard />
      <RasterNotice :empty="!tiles.length" />
      <!-- Die neue Session steht sofort im Raster, dort, wo sie nach dem Start steht (T16). -->
      <SessionTile
        v-for="tile in tiles"
        :key="tile.key"
        :class="{ 'filtered-out': filteredOut(tile.session) }"
        :session="tile.session"
        :provisional="tile.provisional"
        @open="openTile(tile)"
        @slot="(id, slot) => emit('slot', id, slot)"
      />
      <!-- Die Shells als eigener Block hinter allen Sessions, nach Erstellung; kein Status, also kein Filter (terminal/42). -->
      <ShellTile
        v-for="shell in shells.shells"
        :key="`shell:${shell.id}`"
        :class="{ 'filtered-out': !!statusFilter }"
        :shell="shell"
        @slot="(id, slot) => emit('shellSlot', id, slot)"
      />
    </div>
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
 * So viele Spalten, wie Platz ist (U6). 428 px: Mit dem Maßstab 0,64 der
 * Vorschau (TerminalPane.vue) zeigt eine Kachel 80 Spalten des Terminals
 * (80 × 7,62 px × 0,64 + Ränder), und bei 1200 × 800 bleiben es zwei Spalten.
 */
.raster {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(428px, 100%), 1fr));
  grid-auto-rows: minmax(240px, auto);
  align-content: start;
  gap: 14px;
  padding-bottom: 36px;
}

/* Noch keine Sessions: eine Spalte, die Karte so breit wie eine Kachel und nur so hoch wie nötig, der Hinweis darunter. */
.raster.empty {
  grid-template-columns: minmax(0, 428px);
  grid-auto-rows: auto;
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
