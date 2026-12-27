/**
 * Was das Raster der Übersicht zeigt (`SessionOverview.vue`, infrastructure/24, infrastructure/27): die
 * Kacheln in ihrer Reihenfolge, welche davon Filter oder Worktree-Ansicht nur unsichtbar machen
 * (samt Terminal), welche Terminals dazu stehen und wann die Zeile der Filter, der leere
 * Hinweis, die Filtermeldung und die Hinweise auf wartende Sessions stehen. Je Frage eine
 * Funktion: `useOverviewRaster` ruft jede in ihrem eigenen `computed`.
 */
import type { SessionId } from '../../../shared/brands'
import type { PathPlatform } from '../../../shared/path-containment'
import type { Session } from '../../../shared/session'
import { rasterTiles, type RasterTile, type TileSession } from './raster-tiles'
import { sortedSessions, type Grouping, type StatusChoice } from './session-identity'
import type { Build } from './start-steps'
import { isFilteredOut } from './status-filter'
import { shellsIn } from './worktree-list'

/** Der gezeigte Worktree, `path: null` der Hauptordner; ohne: das ganze Raster. */
type ShownWorktree = { path: string | null } | undefined

/**
 * Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz; leer, bis die
 * Sessions gelesen sind. Gruppiert wie gewählt, in der Ansicht eines Worktrees immer nach Status:
 * „braucht dich“ zuerst (worktree-management/29).
 */
export function overviewTiles(input: {
  inRaster: readonly Session[] | undefined
  all: readonly Session[] | undefined
  newSession: { build: Build } | undefined
  builds: ReadonlyMap<SessionId, Build>
  group: Grouping
  worktree: ShownWorktree
}): RasterTile[] {
  if (input.inRaster === undefined) return []
  const { newSession, builds } = input
  const arranged = rasterTiles({ sessions: input.inRaster, all: input.all ?? [], newSession, builds })
  return sortedSessions(arranged, input.worktree ? 'default' : input.group, (tile) => tile.session)
}

/**
 * Verborgen, samt Terminal: vom Statusfilter, von Anbieter, Art oder Konto (`accepts`) oder, in
 * der Ansicht eines Worktrees, weil die Session in einem anderen läuft.
 */
export function isTileHidden(
  session: TileSession,
  view: { statusFilter: readonly StatusChoice[]; worktree: ShownWorktree; accepts: (session: TileSession) => boolean }
): boolean {
  const outside = !!view.worktree && (session.worktree ?? null) !== view.worktree.path
  return isFilteredOut(view.statusFilter, session) || outside || !view.accepts(session)
}

/** Die Terminals im Raster: die zum Filter passen und, in der Ansicht eines Worktrees, dort starten. */
export function shellsInView<T extends { id: string; folder?: string | undefined; worktree?: string | undefined }>(
  shells: readonly T[],
  view: { worktree: ShownWorktree; roots: readonly string[]; platform: PathPlatform; accepts: (shell: T) => boolean }
): T[] {
  const { worktree } = view
  const there = worktree && new Set(shellsIn(shells, worktree.path, view.roots, view.platform).map(({ id }) => id))
  return shells.filter((shell) => view.accepts(shell) && (!there || there.has(shell.id)))
}

/** Was die Hinweise über und im Raster wissen müssen: nur Zahlen und Schalter. */
interface RasterFacts {
  worktree: ShownWorktree
  /** Die Sessions sind gelesen. */
  read: boolean
  /** Die Sessions ließen sich nicht lesen. */
  failed: boolean
  /** Ein Filter ist gesetzt. */
  filtered: boolean
  tiles: number
  shells: number
  visibleTiles: number
  visibleShells: number
}

/** Die Sessions sind gelesen, und weder eine Session noch ein Terminal steht im Raster. */
const rasterEmpty = (facts: RasterFacts): boolean => facts.read && !facts.tiles && !facts.shells

/** Die Zeile der Filter: in der Ansicht eines Worktrees nur, solange einer gesetzt ist. */
export function showsFilterRow(facts: RasterFacts): boolean {
  return facts.filtered || (!facts.worktree && !rasterEmpty(facts))
}

/** Der Hinweis zum leeren Raster, nicht in der Ansicht eines Worktrees. */
export function isNoticeEmpty(facts: RasterFacts): boolean {
  return !facts.worktree && !facts.tiles && !facts.shells
}

/**
 * Nur die Karte „Neue Session“ steht da, auch wenn die Sessions anderer Worktrees nur verborgen
 * sind: Sie braucht keine hohe Zeile.
 */
export function isOnlyCard(facts: RasterFacts): boolean {
  return rasterEmpty(facts) || (!!facts.worktree && facts.read && !facts.visibleTiles && !facts.visibleShells)
}

/** Ein gesetzter Filter lässt nichts übrig; nicht, wenn die Sessions gar nicht zu lesen waren. */
export function isEmptyFilter(facts: RasterFacts): boolean {
  return facts.filtered && !facts.visibleTiles && !facts.visibleShells && !facts.failed
}

/** Die Hinweise auf Wartende: nicht in der Ansicht eines Worktrees, und nur, wenn der Statusfilter „braucht dich“ zulässt. */
export function showsAttention(worktree: ShownWorktree, statusFilter: readonly StatusChoice[]): boolean {
  return !worktree && (!statusFilter.length || statusFilter.includes('needs-you'))
}
