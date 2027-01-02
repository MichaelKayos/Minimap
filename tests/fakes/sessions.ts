/** Die Sessions mit Ersatzteilen für die Tests unter `tests/unit/main/sessions/`. */
import { vi } from 'vitest'
import { createSessions } from '@src/main/sessions/sessions'
import type { LocatedSession, TranscriptChange } from '@src/main/ports/claude-data'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import type { EventSink } from '@src/main/ports/event-sink'
import type { ListedAgent } from '@src/main/ports/claude-cli'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import { memoryAppData } from './app-data'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { fakeClaudeData, fakeDesktopArchive, fakeTranscriptIndex } from './claude-data'

export type EnvironmentPage = ReturnType<WindowRegistry['environmentPages']>[number]

/** Die Worktrees der Umgebung (worktree-management/08, 11); ohne Angabe keine, wie ohne Git. */
interface FakeWorktrees {
  sessionRegister?: import('@src/main/sessions').SessionRegister
  headlessRoot?: AbsolutePath
  enabled?: () => boolean
  roots?: string[]
  removed?: string[]
  sessionCwdsChanged?: (path: string, folders: readonly string[]) => void
  /** Der Sink der Ereignisse (erweiterungen/14, 20); ohne meldet die Abfrage nichts. */
  events?: Pick<EventSink, 'publish'>
  /** Die Kennungen im Register der nativen Sessions (session-ereignisse/02, Q11). */
  nativeClaudeIds?: () => SessionId[]
  /** Die Sessions, die Erweiterungen selbst führen. */
  pluginSessions?: () => Promise<ReadonlySet<SessionId>>
  /** Das Konto einer Session (mehrere-konten/03). */
  accountOf?: (id: SessionId) => string | undefined
  /** Was `claude agents --json` nennt; ohne Angabe nichts. */
  agents?: ListedAgent[]
  /** Die zuletzt geöffneten Projekte. */
  recent?: string[]
  /** Jede offene Umgebung, auch ohne Fenster (agenten-zugriff/47); ohne Angabe die der Fenster. */
  openEnvironments?: () => readonly AbsolutePath[]
  /** Ebenso, ohne die eines Client-Tokens; ohne Angabe alle offenen. */
  chosenEnvironments?: () => readonly AbsolutePath[]
  /** Der Text der `.git`-Dateien nach ihrem Pfad; `null`: ein Ordner. */
  git?: Record<string, string | null>
}

export function sessionsWithFakes(
  environmentPages: () => EnvironmentPage[] = () => [],
  listSessions: () => Promise<LocatedSession[]> = async () => [],
  {
    roots = [],
    removed = [],
    sessionCwdsChanged,
    enabled = () => true,
    events,
    accountOf,
    agents = [],
    recent = [],
    git = {},
    ...ownedElsewhere
  }: FakeWorktrees = {}
) {
  const transcripts = fakeTranscriptIndex()
  const archive = fakeDesktopArchive()
  const listAgents = vi.fn(async () => agents)
  /** Wer gerade auf die Terminals hört (`onAttachmentsChanged` in `terminals.ts`). */
  const attachments = new Set<(exitedId?: SessionId) => void>()
  const { data, transcriptChanged } = fakeClaudeData({ transcripts, archive, listSessions })
  const sessions = createSessions({
    enabled,
    platform: { id: 'win32' },
    cli: { listAgents, ...(accountOf && { accountOf }) },
    data,
    gitFiles: {
      kind: async (path) => (git[path] === null ? 'directory' : git[path] === undefined ? undefined : 'file'),
      readText: async (path) => git[path] ?? undefined
    },
    origins: jsonProfile(memoryAppData().appData, { error: vi.fn() }, 'posix').origins,
    registry: { startPage: () => null, environmentPages, showAttention: vi.fn(), focusedPage: () => null },
    onFocus: () => ({ dispose: vi.fn() }),
    isAttached: () => false,
    onAttachmentsChanged: (listener) => {
      attachments.add(listener)
      return { dispose: () => void attachments.delete(listener) }
    },
    sessionCleared: vi.fn(),
    isStopping: () => false,
    recentEnvironments: () => recent.map((path) => ({ path: absolutePath(path) })),
    worktreeRootsOf: () => roots,
    removedWorktreesOf: () => removed,
    ...(sessionCwdsChanged && { sessionCwdsChanged }),
    ...ownedElsewhere,
    events,
    log: { error: vi.fn(), info: vi.fn() }
  })
  return {
    sessions,
    data,
    transcripts,
    archive,
    listAgents,
    attachments,
    changed: (change?: TranscriptChange) => transcriptChanged(change)
  }
}
