/**
 * Der Projektumschalter des Handys (remote-control/83): offene und zuletzt geöffnete Projekte. Läuft am Rechner nur die
 * Startseite, öffnet das Handy darüber ein Projekt; dabei gelten dieselben Regeln wie beim Klick auf dessen Karte.
 */
import type { RemoteProjects } from '../ports/remote-control'
import type { projectIds } from './phone-ids'
import type { RemoteSources } from './sources'
import type { remoteSessions } from './visible-sessions'

interface ProjectsParts {
  sources: Pick<RemoteSources, 'recentEnvironments' | 'openProject' | 'log'>
  remote: Pick<ReturnType<typeof remoteSessions>, 'isOpen'>
  projects: Pick<ReturnType<typeof projectIds>, 'list' | 'idFor' | 'pathOf'>
  /** Ob die Freigabe noch läuft. */
  current: () => boolean
}

export function projectSwitcher({ sources, remote, projects, current }: ProjectsParts): RemoteProjects {
  /** Die geschlossenen, das zuletzt geöffnete zuerst, ohne die mit fehlendem Ordner. */
  const closed = () =>
    sources
      .recentEnvironments()
      .filter(({ path, missing }) => !missing && !remote.isOpen(path))
      .map(({ path, name }) => ({ id: projects.idFor(path), name, closed: true as const }))
  return {
    list: () => (current() ? [...projects.list(), ...closed()] : []),
    async open({ project }, authorized) {
      const path = current() && authorized() ? projects.pathOf(project) : undefined
      if (path === undefined) return { reason: 'missing' }
      if (remote.isOpen(path)) return {}
      try {
        await sources.openProject(path)
      } catch (error) {
        sources.log.error('remote-control.project.open', error)
      }
      if (remote.isOpen(path)) return {}
      const left = sources.recentEnvironments().find((recent) => recent.path === path)
      return { reason: left && !left.missing ? 'failed' : 'missing' }
    }
  }
}
