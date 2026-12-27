/**
 * Ein Eintrag im Register der nativen Sessions für Tests (session-ereignisse/02): eine freie Session ohne Verlauf,
 * gebaut über die Schemas, nie mit `as`.
 */
import * as v from 'valibot'
import { nativeOverview } from '../../src/main/sessions/native-overview'
import type { NativeEntry } from '../../src/main/sessions/native-store'
import type { AbsolutePath, SessionId } from '../../src/shared/brands'
import { accountId, providerId, threadId } from '../../src/shared/sessions/native-values'

interface Seed {
  sessionId: SessionId
  environment: AbsolutePath
  /** Die Kennung des Anbieters, ohne Angabe `claude`. */
  provider?: string
  parentLink?: NativeEntry['parentLink']
}

export function nativeEntry({ sessionId, environment, provider = 'claude', parentLink }: Seed): NativeEntry {
  const snapshot = {
    sessionId,
    providerId: v.parse(providerId, provider),
    accountId: v.parse(accountId, 'local'),
    threadId: v.parse(threadId, 'thread'),
    sequence: 0,
    lastRun: null,
    phase: 'free' as const
  }
  return {
    kind: 'native',
    environment,
    cwd: environment,
    ...(parentLink && { parentLink }),
    conversation: { snapshot, history: [] }
  }
}

/**
 * Das Register als Quelle für die Erweiterungs-API (session-ereignisse/07): die echte Zusammenfassung
 * (`nativeOverview`, dieselbe Abbildung wie die Liste der App) und die Stände je Umgebung, wie `list` sie liefert.
 */
export function nativeRegister(entries: readonly NativeEntry[]) {
  const overview = nativeOverview(
    () => ({ value: [...entries] }),
    () => ({ value: true })
  )
  return {
    overview,
    list: (root: AbsolutePath) => ({
      value: entries.filter((entry) => entry.environment === root).map((entry) => entry.conversation.snapshot)
    })
  }
}
