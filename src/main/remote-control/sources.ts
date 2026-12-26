/**
 * Was die Fernsteuerung vom übrigen Hauptprozess braucht. Der Zusammenbau der Routen (`src/main/ipc/routes/all.ts`)
 * füllt es; hier stehen nur Typen.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ImplOf } from '../../shared/capabilities'
import type { RecentEnvironment } from '../../shared/environment'
import type { PathPlatform } from '../../shared/path-containment'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { NativeIdea } from '../../shared/sessions/native-idea'
import type { WindowConnection } from '../ports/connection'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { HandedPulls } from '../ports/handed-pulls'
import type { IdeaPublish } from '../ports/idea-publish'
import type { Logger } from '../ports/logger'
import type { RemoteControl } from '../ports/remote-control'
import type { OpenEnvironment, WindowRegistry } from '../ports/window-registry'
import type { NativeSessions, Sessions } from '../sessions'
import type { Terminals } from '../terminal'

/** Ein nativer Chat, wie der Session-Manager ihn führt. */
export type NativeItem = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']

export type PullViews = ImplOf<'pull-request-view', 'main'>
export type PullSessions = ImplOf<'pull-request-sessions', 'main'>
export type PullHandover = ImplOf<'pull-request-handover', 'main'>
export type InboxChats = ImplOf<'inbox-chats', 'main'>
export type AgentProfiles = ImplOf<'agent-profiles', 'main'>

/** `setup`: Die Befehle der Vorbereitung brauchen eine Zustimmung. `branch`: der Worktree, der dabei entstand und bleibt. */
export type NewChatWorktree = { path: string; branch: string } | { reason: 'setup' | 'worktree'; branch?: string }

/** Der Branch eines Pull Requests auf GitHub und sein Commit. */
export interface PullBranch {
  branch: string
  head: string
  /** Den Branch gibt es hier schon, nur in keinem Worktree. */
  existing?: true
}

/**
 * Neue Worktrees für Starts ohne Dialog; gebunden an ein Fenster des Projekts, das der Aufrufer nennt. Der einer Idee
 * (`idea`) heißt nach ihrem Bereich und beginnt beim Hauptbranch, der eines Pull Requests (`pull`) checkt dessen Branch aus.
 */
export interface ChatWorktrees {
  available(root: AbsolutePath): Promise<boolean>
  create(
    root: AbsolutePath,
    start: {
      providerId: string
      page: WindowConnection
      current: () => boolean
      idea?: NativeIdea | undefined
      pull?: PullBranch
    }
  ): Promise<NewChatWorktree>
}

interface RemoteStartSources {
  /** Das Standardkonto des Ordners für Claude, wie bei jedem Start ohne Wahl eines Kontos. */
  account(root: AbsolutePath): string | undefined
  worktrees: ChatWorktrees
}

/** Die Uhr des Rechners; Tests geben eine eigene, statt zu warten. */
interface Clock {
  now(): number
  wait(ms: number): Promise<void>
}

export interface RemoteSources {
  clock: Clock
  /** Der lokale Server; fehlt er, lässt sich nichts freigeben. */
  host?: RemoteControl | undefined
  profile: string
  /** Ob die Freigabe mit der App beginnt (Einstellung `remoteControlAutoStart`). */
  autoStart?: boolean
  pathPlatform: PathPlatform
  registry: Pick<WindowRegistry, 'environmentPages'>
  /** Die zuletzt geöffneten Projekte, für die Namen der geschlossenen. */
  recentEnvironments(): readonly (OpenEnvironment & Pick<RecentEnvironment, 'missing'>)[]
  /** Öffnet ein zuletzt geöffnetes Projekt in seinem Fenster; ob es gelang, sagt danach das Register der Fenster. */
  openProject(path: AbsolutePath): Promise<void>
  permitted(root: string, cwd: string, model?: string): boolean
  /** Was ein Start vom Handy braucht (remote-control/10). */
  start: RemoteStartSources
  /** Wer die Pull Requests anbietet (remote-control/12), bei jeder Frage neu gelesen; ohne Anbieter nichts. */
  pulls: () => PullViews | undefined
  /** Wer ihre Worktrees und Sessions kennt (remote-control/13), ebenso. */
  pullSessions: () => PullSessions | undefined
  /** Wer sie dem Autopiloten übergibt (remote-control/23), ebenso. */
  pullHandover: () => PullHandover | undefined
  /** Wer die Unterhaltungen der Inbox (remote-control/80) und ihre Agenten (81) kennt, ebenso. */
  inboxChats: () => InboxChats | undefined
  agentProfiles: () => AgentProfiles | undefined
  /** Die Prompttexte aus dem einen Dienst, für die Übergabe an einen neuen Chat (remote-control/11). */
  promptText: PromptTextOf
  /** Für den Entwurf einer Idee in ihrem Worktree (remote-control/21). */
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  /** Legt aus einer Idee den Draft-PR an (remote-control/22); fehlt es, geht das hier nicht. */
  publish?: IdeaPublish | undefined
  /** Gleicht den Worktree eines Pull Requests mit seinem Branch auf GitHub ab, bevor und nachdem jemand den Autopiloten berät (25), und holt den Branch für einen neuen (29). */
  branches?: Pick<HandedPulls, 'advance' | 'pushed' | 'start'> | undefined
  log: Pick<Logger, 'info' | 'warn' | 'error'>
  list: Pick<
    Sessions,
    | 'onListed'
    | 'keepWatching'
    | 'sessionInEnvironment'
    | 'listedNow'
    | 'environmentList'
    | 'runningElsewhere'
    | 'listedAfresh'
    | 'cwdInEnvironment'
    | 'sessionHistory'
  >
  terminals: Pick<
    Terminals,
    'observeOutput' | 'terminalForInput' | 'terminalOwner' | 'beginPrompt' | 'endPrompt' | 'isChanging'
  >
}
