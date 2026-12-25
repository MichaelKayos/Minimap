/**
 * Welche Sessions das Handy sieht (remote-control/08): jede laufende dieses Rechners, die der offenen Projekte und,
 * nur lesbar, die der übrigen. Jede steht einmal da, auch wenn mehrere offene Projekte sie enthalten.
 */
import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { containsPath } from '../../shared/path-containment'
import { identityOf, visible } from '../../shared/remote/rows'
import type { Session } from '../../shared/session'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeSessions } from '../sessions'
import type { RemoteSources } from './sources'

export interface RemoteTarget {
  /** Das Projekt der Session. */
  environment: OpenEnvironment
  /** Das Projekt hat ein Fenster. Nur dann nimmt der Rechner für die Session etwas an. */
  open: boolean
  session: Session
}

export function remoteSessions(sessions: NativeSessions, sources: RemoteSources) {
  const pages = () => sources.registry.environmentPages().filter(({ page }) => !page.isClosed())
  const isOpen = (path: string): boolean => pages().some(({ environment }) => environment.path === path)
  /** Die offenen Projekte, jedes einmal, nach dem Namen. */
  const openProjects = (): OpenEnvironment[] =>
    [...new Map(pages().map(({ environment }) => [environment.path, environment])).values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    )
  /** Ein Fenster des Projekts; ohne ist es nicht offen. */
  const pageOf = (path: string) => pages().find(({ environment }) => environment.path === path)?.page

  function projectAt(path: AbsolutePath): OpenEnvironment {
    const known = sources.recentEnvironments().find((recent) => recent.path === path)
    return { path, name: known?.name ?? (basename(path) || path) }
  }

  /** Von zwei offenen Projekten mit derselben Session das, in dessen Fenster sie angehängt ist, sonst das innere. */
  function closer(next: RemoteTarget, before: RemoteTarget): boolean {
    const owner = sources.terminals.terminalOwner(next.session.id)
    const attached = pages().find(({ page }) => page.id === owner?.id)?.environment.path
    if (attached === before.environment.path) return false
    if (attached === next.environment.path) return true
    return containsPath(before.environment.path, next.environment.path, sources.pathPlatform)
  }

  /** Alle Sessions, die das Handy jetzt zeigt, nach einer Kennung, die beim Öffnen und Schließen von Projekten bleibt. */
  async function collect(): Promise<Map<string, RemoteTarget>> {
    const found = new Map<string, RemoteTarget>()
    const listed = new Set<string>()
    function offer(target: RemoteTarget): void {
      const { session } = target
      const identity = identityOf(session)
      // Was ein offenes Projekt kennt, auch archiviert, entscheidet dessen Liste.
      if (!target.open && listed.has(identity)) return
      listed.add(identity)
      if (!visible(session)) return
      const before = found.get(identity)
      if (!before || closer(target, before)) found.set(identity, target)
    }

    const environments = new Map(pages().map(({ environment }) => [environment.path, environment]))
    for (const environment of environments.values()) {
      const other = await sources.list.environmentList(environment.path).catch(() => undefined)
      if (!isOpen(environment.path)) continue
      const own = [...sessions.overview.list(environment.path).sessions, ...(other?.sessions ?? [])]
      for (const session of own) offer({ environment, open: true, session })
    }
    const elsewhere = await sources.list.runningElsewhere().catch(() => [])
    for (const { project, session } of elsewhere) offer({ environment: projectAt(project), open: false, session })
    for (const root of sessions.overview.roots()) {
      if (isOpen(root)) continue
      for (const session of sessions.overview.list(root).sessions)
        offer({ environment: projectAt(root), open: false, session })
    }
    return found
  }

  /**
   * Der frische Stand einer Session der CLI. Nichts, wenn das Handy sie nicht mehr sehen darf: Sie endete, ist
   * archiviert oder ausgeblendet, oder ihr Projekt ging auf oder zu.
   */
  async function latest({ session: { id }, environment, open }: RemoteTarget): Promise<Session | undefined> {
    if (open !== isOpen(environment.path)) return
    const all = open
      ? (await sources.list.environmentList(environment.path)).sessions
      : (await sources.list.runningElsewhere()).map(({ session }) => session)
    const session = all.find((row) => row.id === id)
    return session && visible(session) ? session : undefined
  }

  return { collect, isOpen, openProjects, pageOf, latest }
}
