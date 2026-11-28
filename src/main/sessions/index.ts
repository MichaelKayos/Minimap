/** Die Sessions-Daten für die Umgebungs-Fenster: abfragen und live melden. */
import { channels } from '../../shared/channels'
import type { Session } from '../../shared/session'
import { platform } from '../platform'
import { environmentWindowContents } from '../windows'
import { listAllSessions, sessionsOf } from './session-list'
import { watchTranscripts, type TranscriptIndex } from './transcripts'

/** Änderungen in diesem Zeitraum ergeben nur eine Meldung. */
const PUSH_DELAY_MS = 250

let transcripts: Promise<TranscriptIndex> | undefined
let pushTimer: NodeJS.Timeout | undefined
let pushing = false
let changedAgain = false

// Beobachtet wird erst, wenn ein Umgebungs-Fenster nach Sessions fragt.
function watchedTranscripts(): Promise<TranscriptIndex> {
  transcripts ??= watchTranscripts(platform.claudeDir(), schedulePush)
  return transcripts
}

export async function environmentSessions(environmentPath: string): Promise<Session[]> {
  const watched = await watchedTranscripts()
  return sessionsOf(environmentPath, await listAllSessions(), watched)
}

// Kein Aufschieben bei neuen Änderungen: Eine Session, die ununterbrochen
// schreibt, käme sonst nie in der Oberfläche an.
function schedulePush(): void {
  if (pushing) changedAgain = true
  else pushTimer ??= setTimeout(push, PUSH_DELAY_MS)
}

/** Schickt jedem Umgebungs-Fenster seine neue Liste. Nie zwei Läufe zugleich. */
async function push(): Promise<void> {
  pushTimer = undefined
  pushing = true
  try {
    const targets = environmentWindowContents()
    if (targets.length === 0) return
    const watched = await watchedTranscripts()
    const all = await listAllSessions()
    for (const { environment, contents } of targets) {
      const sessions = await sessionsOf(environment.path, all, watched)
      // Das Fenster kann inzwischen zu sein.
      if (!contents.isDestroyed()) contents.send(channels.sessionsChanged, sessions)
    }
  } catch (error) {
    // Die Fenster behalten die alte Liste, bis die nächste Änderung kommt.
    console.error('Sessions neu lesen:', error)
  } finally {
    pushing = false
    if (changedAgain) {
      changedAgain = false
      schedulePush()
    }
  }
}
