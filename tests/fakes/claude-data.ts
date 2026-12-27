/**
 * Der Port `ClaudeData` als Fakes, voll typisiert (quality/40):
 * Jede Methode des Ports ist da und tut nichts; ein Test überschreibt, was er braucht.
 * `watchTranscripts` hält den Rückruf fest, damit der Test eine Änderung auslösen kann.
 */
import { vi } from 'vitest'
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
    historyOf: async () => ({ value: [] }),
    jobOf: async () => undefined,
    close: vi.fn()
  }
}

/** Ein Archiv ohne archivierte Sessions. */
export function fakeDesktopArchive(): DesktopArchive {
  return { isArchived: () => false, close: vi.fn() }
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
    claudeDefaults: async () => ({}),
    autoModeHidden: async () => false
  }
  return { data, transcriptChanged: (change) => changed(change) }
}
