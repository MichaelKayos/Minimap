/**
 * Die Ports `ClaudeData` und `AppData` als Fakes, voll typisiert (codebase-quality/92):
 * Jede Methode des Ports ist da und tut nichts; ein Test überschreibt, was er braucht.
 * `watchTranscripts` hält den Rückruf fest, damit der Test eine Änderung auslösen kann.
 */
import { vi } from 'vitest'
import type { AppData } from '@src/main/ports/app-data'
import type {
  ClaudeData,
  DesktopArchive,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex
} from '@src/main/ports/claude-data'

/** Ein Index ohne Transkripte: Alles ist leer, `close` zählt. */
export function fakeTranscriptIndex(): TranscriptIndex {
  return {
    canReadSingle: async () => false,
    summaryOf: async () => ({}),
    modifiedAt: () => undefined,
    subagentsOf: async () => undefined,
    startedSessionsOf: async () => [],
    launchedFrom: async () => undefined,
    clearedFrom: async () => undefined,
    neighboursOf: () => [],
    historyOf: async () => [],
    jobOf: async () => undefined,
    close: vi.fn()
  }
}

/** Ein Archiv ohne archivierte Sessions. */
export function fakeDesktopArchive(): DesktopArchive {
  return { isArchived: () => false, close: vi.fn() }
}

/** Die App-Daten ohne Inhalt; `setKey` und `update` merken sich nichts. */
export function fakeAppData(): AppData {
  return {
    read: () => undefined,
    inspect: () => ({ kind: 'missing' }),
    readChecked: () => ({ ok: true, value: undefined }),
    setKey: vi.fn(),
    update: vi.fn()
  }
}

/** Die Daten von Claude Code, leer. `transcriptChanged` löst den Rückruf von `watchTranscripts` aus. */
export function fakeClaudeData(
  parts: {
    transcripts?: TranscriptIndex
    archive?: DesktopArchive
    listSessions?: () => Promise<LocatedSession[]>
  } = {}
): { data: ClaudeData; transcriptChanged: (change?: TranscriptChange) => void } {
  const { transcripts = fakeTranscriptIndex(), archive = fakeDesktopArchive(), listSessions = async () => [] } = parts
  let changed: (change?: TranscriptChange) => void = () => {}
  const data: ClaudeData = {
    listSessions,
    getSessionInfo: async () => undefined,
    renameSession: async () => {},
    archiveSession: async () => {},
    watchTranscripts: async (callback) => {
      changed = callback
      return transcripts
    },
    watchJobs: async () => ({ close: vi.fn() }),
    watchDesktopArchive: async () => archive,
    readHostApp: async () => undefined,
    startedSessionId: async () => undefined,
    liveJobAttachId: async () => undefined,
    settingsVariables: [],
    bypassDisclaimerAccepted: () => false,
    claudeDefaults: async () => ({})
  }
  return { data, transcriptChanged: (change) => changed(change) }
}
