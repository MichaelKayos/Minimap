/**
 * Welche Sessions das Handy sieht (remote-control/08): jede laufende dieses Rechners, die der offenen Projekte und,
 * nur lesbar, die der übrigen. Jede steht einmal da, auch wenn mehrere offene Projekte sie enthalten.
 */
import { goesOn } from './resting'
import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { containsPath } from '../../shared/path-containment'
import type { RemoteRow } from '../../shared/remote'
import { isComplete } from '../../shared/remote/draft'
import { identityOf, visible } from '../../shared/remote/rows'
import type { Session } from '../../shared/session'
import { openRequests } from '../../shared/sessions/native-session'
import { startOf } from '../../shared/util/cut-text'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeOrigin } from '../../shared/sessions/native-branch'
import { originsOf, type NativeSessions } from '../sessions'
import { gistOf } from './branches'
import { ideaDraft } from './idea-draft'
import type { RemoteSources } from './sources'

const QUESTION_CHARS = 200
const lineOf = (subject: string): string => startOf(subject.split('\n', 1)[0]!, QUESTION_CHARS)

export interface RemoteTarget {
  /** Das Projekt der Session. */
  environment: OpenEnvironment
  /** Das Projekt hat ein Fenster. Nur dann nimmt der Rechner für die Session etwas an. */
  open: boolean
  session: Session
  /** Eine Idee (remote-control/20); sie bleibt auch stehen, wenn ihr Chat gerade nicht läuft. */
  idea?: RemoteRow['idea']
  /** Die offene Anfrage eines nativen Chats. */
  asks?: RemoteRow['asks']
  /** Ein nativer Chat: der erste Satz seiner letzten Antwort und woraus er entstand. */
  gist?: string
  origins?: NativeOrigin[]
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

  /** Ein nativer Chat, bei einer Idee mit ihrer offenen Frage. Was `goesOn`, geht auch aus der Ruhe mit der nächsten Nachricht weiter. */
  function chatOf(environment: OpenEnvironment, open: boolean, session: Session): RemoteTarget {
    const found = sessions.find(environment.path, session.id)
    if ('reason' in found) return { environment, open, session }
    const { snapshot, entry } = found.value
    const pending = snapshot.phase === 'active' && !snapshot.control ? openRequests(snapshot) : []
    const [first] = pending
    const asks = first && { asks: { kind: first.kind, subject: lineOf(first.subject) } }
    const asked = pending.find(({ kind }) => kind === 'question')
    const resting = !session.status || session.status === 'ended'
    const shown: Session = resting ? { ...session, status: 'free', location: 'app' } : session
    const gist = gistOf(found.value, sources.promptText)
    const chat = { environment, open, origins: originsOf(entry), ...(gist && { gist }), ...asks }
    if (!entry.idea) return { ...chat, session: goesOn(found.value) ? shown : session }
    return { ...chat, session: shown, idea: asked ? { question: lineOf(asked.subject) } : {} }
  }

  /** Dazu, was der Entwurf einer Idee offen lässt; arbeitet ihr Agent, ist das noch nicht die Frage an den Nutzer. */
  async function withDraft(target: RemoteTarget): Promise<RemoteTarget> {
    const { idea, session, environment } = target
    const found = idea && sessions.find(environment.path, session.id)
    if (!found || 'reason' in found || !found.value.entry.idea) return target
    const draft = await ideaDraft(sources.files, found.value.entry.cwd, found.value.entry.idea)
    const question = idea.question ?? (session.status === 'free' ? draft.open[0] : undefined)
    const complete = !question && isComplete(draft)
    return { ...target, idea: { ...(question && { question }), ...(complete && { complete }) } }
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
      for (const session of sessions.overview.list(environment.path).sessions) offer(chatOf(environment, true, session))
      for (const session of other?.sessions ?? []) offer({ environment, open: true, session })
    }
    const elsewhere = await sources.list.runningElsewhere().catch(() => [])
    for (const { project, session } of elsewhere) offer({ environment: projectAt(project), open: false, session })
    for (const root of sessions.overview.roots()) {
      if (isOpen(root)) continue
      for (const session of sessions.overview.list(root).sessions) offer(chatOf(projectAt(root), false, session))
    }
    await Promise.all([...found].map(async ([key, target]) => found.set(key, await withDraft(target))))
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

  return { collect, isOpen, openProjects, pageOf, latest, chatOf }
}
