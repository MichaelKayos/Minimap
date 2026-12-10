/** Die Sessions mit Ersatzteilen für die Tests unter `tests/unit/main/sessions/`. */
import { vi } from 'vitest'
import { createSessions } from '@src/main/sessions/sessions'
import type { LocatedSession, TranscriptChange } from '@src/main/ports/claude-data'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import type { SessionId } from '@src/shared/brands'
import { fakeAppData, fakeClaudeData, fakeDesktopArchive, fakeTranscriptIndex } from './claude-data'

export type EnvironmentPage = ReturnType<WindowRegistry['environmentPages']>[number]

export function sessionsWithFakes(
  environmentPages: () => EnvironmentPage[] = () => [],
  listSessions: () => Promise<LocatedSession[]> = async () => []
) {
  const transcripts = fakeTranscriptIndex()
  const archive = fakeDesktopArchive()
  const listAgents = vi.fn(async () => [])
  /** Wer gerade auf die Terminals hört (`onAttachmentsChanged` in `terminals.ts`). */
  const attachments = new Set<(exitedId?: SessionId) => void>()
  const { data, transcriptChanged } = fakeClaudeData({ transcripts, archive, listSessions })
  const sessions = createSessions({
    // Unter Windows gibt es auch den Zeitgeber für die Titel.
    platform: { id: 'win32' },
    cli: { listAgents },
    data,
    appData: fakeAppData(),
    registry: { startPage: () => null, environmentPages, showAttention: vi.fn(), focusedPage: () => null },
    onFocus: () => ({ dispose: vi.fn() }),
    isAttached: () => false,
    onAttachmentsChanged: (listener) => {
      attachments.add(listener)
      return { dispose: () => void attachments.delete(listener) }
    },
    sessionCleared: vi.fn(),
    isStopping: () => false,
    recentEnvironments: () => [],
    log: { error: vi.fn(), info: vi.fn() }
  })
  return {
    sessions,
    transcripts,
    archive,
    listAgents,
    attachments,
    changed: (change?: TranscriptChange) => transcriptChanged(change)
  }
}
