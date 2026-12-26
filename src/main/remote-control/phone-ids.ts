/**
 * Die Kennungen, unter denen das Handy Sessions und Projekte kennt, statt ihrer IDs und Pfade auf dem Rechner. Eine
 * Kennung gilt, solange die Freigabe läuft; aus ihr findet nur der Rechner zurück.
 */
import type { AbsolutePath } from '../../shared/brands'
import { identityOf } from '../../shared/remote/rows'
import type { remoteSessions, RemoteTarget } from './visible-sessions'

export function sessionIds() {
  const ids = new Map<string, string>()
  const targets = new Map<string, RemoteTarget>()
  return {
    /** Die Kennung der Session; sie bleibt, wenn ihr Projekt auf- oder zugeht. */
    idOf(target: RemoteTarget): string {
      const identity = identityOf(target.session)
      const id = ids.get(identity) ?? crypto.randomUUID()
      ids.set(identity, id)
      targets.set(id, target)
      return id
    },
    /** Die Kennung einer Session, die das Handy schon kennt. */
    knownId: (session: Parameters<typeof identityOf>[0]): string | undefined => ids.get(identityOf(session)),
    targetOf: (id: string): RemoteTarget | undefined => targets.get(id),
    /**
     * Vor einem Lesen der Liste gerufen, danach mit dem Gefundenen: Was davor bekannt war und fehlt, wird vergessen. Was
     * erst während des Lesens dazukommt, stammt aus einem neueren Lesen und bleibt.
     */
    keepOnly() {
      const before = [...ids]
      return (found: ReadonlyMap<string, RemoteTarget>): void => {
        for (const [identity, id] of before)
          if (!found.has(identity)) {
            ids.delete(identity)
            targets.delete(id)
          }
      }
    }
  }
}

/** Ein Projekt behält seine Kennung, wenn sein Fenster auf- oder zugeht. */
export function projectIds(
  remote: Pick<ReturnType<typeof remoteSessions>, 'openProjects'>,
  /** Ob die Freigabe noch läuft. */
  current: () => boolean
) {
  const ids = new Map<AbsolutePath, string>()
  function idFor(path: AbsolutePath): string {
    const id = ids.get(path) ?? crypto.randomUUID()
    ids.set(path, id)
    return id
  }
  const open = () =>
    (current() ? remote.openProjects() : []).map((environment) => ({
      id: idFor(environment.path),
      name: environment.name,
      environment
    }))
  return {
    /** Die Kennung jedes Projekts, auch eines geschlossenen; zurück führt `pathOf`. */
    idFor,
    pathOf: (id: string) => [...ids].find(([, known]) => known === id)?.[0],
    list: () => open().map(({ id, name }) => ({ id, name })),
    /** Die Kennung eines offenen Projekts. */
    idOf: (root: AbsolutePath) => open().find(({ environment }) => environment.path === root)?.id,
    projectOf: (id: string) => open().find((project) => project.id === id)?.environment
  }
}
