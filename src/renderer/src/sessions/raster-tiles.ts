/**
 * Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz
 * (T16). Reine Funktion.
 */
import { sessionRank, unknownRank, type Session, type SessionStatus } from '../../../shared/session'
import type { Build } from './start-steps'
import type { SessionId } from '../../../shared/brands'

/** Die Session einer Kachel. Die startende hat noch keine ID: `''` (architecture/102). */
export type TileSession = Omit<Session, 'id'> & { id: SessionId | '' }

/** Die Kachel gehört zu einer Session mit ID, nicht zur startenden. */
export function hasId(session: TileSession): session is Session {
  return session.id !== ''
}

/** Eine fertige Kachel: nicht vorläufig, mit ID. Nur sie bietet Menü, Umbenennen, Beenden und Ticket an. */
export function isSettled(session: TileSession, provisional: boolean | undefined): session is Session {
  return !provisional && hasId(session)
}

export interface RasterTile {
  /** Bleibt für eine neue Session vom Klick an gleich, auch wenn die ID kommt. */
  key: string
  session: TileSession
  /** Noch nicht in der Liste: Daten aus dem Start. */
  provisional: boolean
}

/** Kleiner steht weiter vorn. Ohne bekannten Status gilt `unknownRank`: vor den beendeten. */
export function rasterRank(status: SessionStatus | undefined): number {
  return status ? sessionRank[status] : unknownRank
}

/** Der Schlüssel einer neuen Session hängt am Klick, nicht an der ID. */
function keyOf(id: SessionId | '', build: Build | undefined): string {
  return build?.fresh ? `start-${build.startedAt}` : id
}

function provisional(id: SessionId | '', build: Build): TileSession {
  return { id, cwd: '', lastActivity: build.startedAt, archived: false, status: build.expected, title: build.name }
}

/**
 * `sessions`: die Sessions des Rasters in der Folge der Liste (nach Startzeit).
 * Eine neue Session ohne Status zählt mit dem erwarteten; eine, die die
 * Erkennung noch nicht kennt, kommt mit Daten aus dem Start dazu, als
 * jüngste ans Ende ihres Status. `all`: alle Sessions der Liste, auch
 * archivierte und beendete. Eine davon kennt die Erkennung schon: Sie kommt
 * nicht aus dem Start zurück ins Raster.
 */
export function rasterTiles(input: {
  sessions: readonly Session[]
  all: readonly Pick<Session, 'id'>[]
  newSession?: { build: Build } | undefined
  builds: ReadonlyMap<SessionId, Build>
}): RasterTile[] {
  const listed = new Set(input.all.map(({ id }) => id))
  const tiles: (RasterTile & { status: SessionStatus | undefined })[] = input.sessions.map((session) => {
    const build = input.builds.get(session.id)
    const status = session.status ?? (build?.fresh ? build.expected : undefined)
    return { key: keyOf(session.id, build), session, provisional: false, status }
  })
  for (const [id, build] of input.builds) {
    if (build.fresh && !listed.has(id)) {
      tiles.push({ key: keyOf(id, build), session: provisional(id, build), provisional: true, status: build.expected })
    }
  }
  const start = input.newSession?.build
  if (start && !tiles.some(({ key }) => key === keyOf('', start))) {
    tiles.push({ key: keyOf('', start), session: provisional('', start), provisional: true, status: start.expected })
  }
  // Stabil: Innerhalb eines Status bleibt die Folge der Liste.
  return tiles
    .sort((a, b) => rasterRank(a.status) - rasterRank(b.status))
    .map(({ key, session, provisional: early }) => ({ key, session, provisional: early }))
}

/** Ein Platz im Raster: eine Kachel oder, ohne `tile`, die Karte „Neue Session“. */
interface RasterPlace {
  key: string
  tile?: RasterTile
}

/**
 * Die Plätze des Rasters: die Karte „Neue Session“ vorn, mit `needsYouFirst`
 * (Ansicht eines Worktrees, worktree-management/29) hinter den Kacheln am
 * Anfang, die dich brauchen. Eine Liste, damit keine Kachel beim Wechsel neu
 * entsteht und ihr Terminal verliert.
 */
export function rasterPlaces(tiles: readonly RasterTile[], needsYouFirst: boolean): RasterPlace[] {
  const places: RasterPlace[] = tiles.map((tile) => ({ key: tile.key, tile }))
  const others = needsYouFirst ? tiles.findIndex(({ session }) => session.status !== 'needs-you') : 0
  places.splice(others < 0 ? tiles.length : others, 0, { key: 'new-session' })
  return places
}

/**
 * Was ein Klick auf eine Kachel öffnet: ohne ID den Start der neuen Session,
 * eine Session aus dem Start nur ihr Terminal, sonst die Session selbst.
 */
export function tileAction({
  session,
  provisional
}: Pick<RasterTile, 'session' | 'provisional'>): 'starting' | 'show' | 'open' {
  if (!session.id) return 'starting'
  return provisional ? 'show' : 'open'
}
