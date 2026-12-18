import { computed } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { PathPlatform } from '../../../shared/path-containment'
import type { Session } from '../../../shared/session'
import {
  isEmptyFilter,
  isNoticeEmpty,
  isOnlyCard,
  isTileHidden,
  overviewTiles,
  shellsInView,
  showsAttention,
  showsFilterRow
} from '../sessions/overview-raster'
import { rasterPlaces, type TileSession } from '../sessions/raster-tiles'
import type { Build } from '../sessions/start-steps'
import { countsShown, statusCounts } from '../sessions/status-filter'
import { sessionsIn } from '../sessions/worktree-list'
import type { useSessionFilters } from '../stores/session-filters'
import type { ShellEntry } from '../stores/shells'

type Filters = Pick<
  ReturnType<typeof useSessionFilters>,
  'group' | 'selection' | 'active' | 'acceptsIdentity' | 'acceptsShell'
>

/** Woraus das Raster seine Kacheln nimmt; die Komponente reicht die Stores herein. */
interface RasterSources {
  inRaster: () => Session[] | undefined
  sessions: () => Session[] | undefined
  ended: () => Session[] | undefined
  /** Die Sessions ließen sich nicht lesen. */
  failed: () => boolean
  newSession: () => { build: Build } | undefined
  builds: () => ReadonlyMap<SessionId, Build>
  shells: () => readonly ShellEntry[]
  /** Der gezeigte Worktree, `path: null` der Hauptordner, auch hinter einem Overlay; ohne: das ganze Raster. */
  worktree: () => { path: string | null } | undefined
  /** Die Ordner aller Worktrees, um Terminals ihrem Worktree zuzuordnen. */
  roots: () => string[]
  platform: PathPlatform
  /** Gewählt ist die Tabelle statt der Kacheln. */
  table: () => boolean
  filters: Filters
}

/**
 * Was das Raster der Übersicht zeigt (infrastructure/24): die Kacheln samt startender Session und
 * dem Platz der Karte „Neue Session“, welche davon Filter oder Worktree-Ansicht nur unsichtbar
 * machen (samt Terminal), die Zähler und wann die Zeile der Filter, der leere Hinweis, die
 * Filtermeldung und die Hinweise auf wartende Sessions stehen. Jede Entscheidung steht in
 * `sessions/overview-raster.ts`; hier ruft je ein `computed` sie auf (infrastructure/27).
 */
export function useOverviewRaster(sources: RasterSources) {
  const { filters } = sources
  const worktreeShown = computed(() => sources.worktree())
  const tiles = computed(() =>
    overviewTiles({
      inRaster: sources.inRaster(),
      all: sources.sessions(),
      newSession: sources.newSession(),
      builds: sources.builds(),
      group: filters.group,
      worktree: worktreeShown.value
    })
  )
  /** Die Kacheln mit der Karte „Neue Session“ an ihrem Platz. */
  const places = computed(() => rasterPlaces(tiles.value, !!worktreeShown.value))
  const tableMode = computed(() => !worktreeShown.value && sources.table())
  /** Der Status aus Zählern und Menü „Filtern“, ein Filter für beide (app-rahmen/74, Entscheidung 18). */
  const statusFilter = computed(() => filters.selection.status ?? [])
  const tileHidden = (session: TileSession): boolean =>
    isTileHidden(session, {
      statusFilter: statusFilter.value,
      worktree: worktreeShown.value,
      accepts: filters.acceptsIdentity
    })
  /** Die beendeten Sessions des gezeigten Worktrees, unter seinem Raster. */
  const endedInWorktree = computed(() =>
    worktreeShown.value ? sessionsIn(sources.ended(), worktreeShown.value.path) : []
  )
  /** Über dem ganzen Raster je Status die Zahl der Sessions, die zu Anbieter, Art und Konto passen (`status-filter.ts`). */
  const counts = computed(() => statusCounts(sources.sessions(), sources.inRaster(), filters.acceptsIdentity))
  const showCounts = computed(() => countsShown(sources.inRaster(), counts.value))
  const visibleTiles = computed(() => tiles.value.filter(({ session }) => !tileHidden(session)))
  const visibleShells = computed(() =>
    shellsInView(sources.shells(), {
      worktree: worktreeShown.value,
      roots: worktreeShown.value ? sources.roots() : [],
      platform: sources.platform,
      accepts: filters.acceptsShell
    })
  )
  const visibleShellIds = computed(() => new Set(visibleShells.value.map((shell) => shell.id)))
  const facts = computed(() => ({
    worktree: worktreeShown.value,
    read: !!sources.sessions(),
    failed: sources.failed(),
    filtered: filters.active,
    tiles: tiles.value.length,
    shells: sources.shells().length,
    visibleTiles: visibleTiles.value.length,
    visibleShells: visibleShells.value.length
  }))

  return {
    tiles,
    places,
    worktreeShown,
    tableMode,
    statusFilter,
    tileHidden,
    onlyCard: computed(() => isOnlyCard(facts.value)),
    showFilterRow: computed(() => showsFilterRow(facts.value)),
    noticeEmpty: computed(() => isNoticeEmpty(facts.value)),
    endedInWorktree,
    counts,
    showCounts,
    visibleTiles,
    visibleShells,
    visibleShellIds,
    emptyFilter: computed(() => isEmptyFilter(facts.value)),
    showAttention: computed(() => showsAttention(worktreeShown.value, statusFilter.value))
  }
}
