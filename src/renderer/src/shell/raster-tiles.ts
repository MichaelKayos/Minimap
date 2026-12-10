/**
 * Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz
 * (T16). Reine Funktion.
 */
import { sessionStatuses, type Session, type SessionStatus } from '../../../shared/session'
import type { Build } from '../sessions/start-steps'

export interface RasterTile {
  /** Bleibt für eine neue Session vom Klick an gleich, auch wenn die ID kommt. */
  key: string
  session: Session
  /** Noch nicht in der Liste: Daten aus dem Start. */
  provisional: boolean
}

/** Kleiner steht weiter vorn. Ohne bekannten Status direkt vor den beendeten. */
export function rasterRank(status: SessionStatus | undefined): number {
  return status ? sessionStatuses.indexOf(status) : sessionStatuses.indexOf('ended') - 0.5
}

/** Der Schlüssel einer neuen Session hängt am Klick, nicht an der ID. */
function keyOf(id: string, build: Build | undefined): string {
  return build?.fresh ? `start-${build.startedAt}` : id
}

function provisional(id: string, build: Build): Session {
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
  builds: ReadonlyMap<string, Build>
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
