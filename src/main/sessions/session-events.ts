/**
 * Die eine Quelle der Ereignisse `session.*` (session-ereignisse/01, ADR 0027 mit Nachtrag vom 18. Dezember 2026).
 * Nur hier gehen `session.status-changed`, `session.run-finished` und `session.ended` an den Sink (`ORIGINS` in
 * `tests/lint/ereignisse-des-kerns.test.ts`). Die Abfrage von `claude agents` (`activity.ts`) gibt ihre Änderungen
 * über `cliChanged` hierher; jede native Session meldet über ihre Beobachtung `watchNative` (session-ereignisse/02)
 * mit denselben Bausteinen `status` und `ended`. So kommt dieselbe Session nie zweimal mit verschiedener Nutzlast:
 * Kennungen aus dem Register der nativen Sessions übergeht die CLI-Seite (`cliIgnores`, Q11).
 *
 * `session.run-finished` (session-ereignisse/03) kommt nur von der nativen Seite: Die CLI kennt kein Ergebnis eines
 * Laufs. Den Grund eines Fehlschlags trägt es nicht; er bleibt im Stand der Session.
 *
 * Die Nutzlast trägt nur Kennungen und Wörter aus geschlossenen Mengen: `kind`, `provider`, wo bekannt
 * `environment`, bei Subsessions `parent`.
 */
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { PayloadOf } from '../../shared/contract/events'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { providerId } from '../../shared/sessions/native-values'
import { nativeStatus } from '../../shared/sessions/native-session'
import type { SessionChange } from '../../shared/sessions/session-changes'
import type { SessionStatus } from '../../shared/session'
import type { EventSink } from '../ports/event-sink'
import { environmentOfCwd, type EnvironmentFolders } from './session-list'
import type { NativeEntry } from './native-store'

/** Der Anbieter jeder CLI-Session: `claude agents` listet nur Sessions von Claude Code. */
const CLI_PROVIDER = v.parse(providerId, DEFAULT_PROVIDER_ID)

export interface SessionEventSource {
  /**
   * Eine Änderung aus dem Vergleich zweier Abfragen (`sessionChanges`). `cwd` ist der Arbeitsordner der Session aus
   * der Abfrage, wenn bekannt; aus ihm folgt `environment`.
   */
  cliChanged(change: SessionChange, cwd: AbsolutePath | undefined): void
  /**
   * Beobachtet eine native Session. Ihr Stand beim Aufruf ist der Ausgangspunkt und meldet nichts: Das Laden des
   * Registers meldet nichts. Fortsetzen (erneutes Anhängen) meldet den neuen Status, wenn er ein anderer ist: eine
   * beendete Session `free`, eine freie nichts. Mit
   * `from: 'announce'` (eine neu geöffnete Session) meldet sie bis `announce` gar nichts: Scheitert ihr Speichern, schließt
   * `open` sie wieder, ohne dass je ein Ereignis zu ihr kam.
   */
  watchNative(entry: NativeOrigin, from?: 'now' | 'announce'): NativeWatch
}

/** Was die Quelle von einer nativen Session liest; der Stand wird bei jedem Wechsel neu gelesen. */
type NativeOrigin = Pick<NativeEntry, 'conversation' | 'environment' | 'parentLink'>

interface NativeWatch {
  /**
   * Der Stand hat sich geändert (`advance` oder `refresh`): meldet einen neu abgeschlossenen Lauf und danach, wenn
   * `nativeStatus` jetzt ein anderer ist, den Status.
   */
  changed(): void
  /** Eine neu geöffnete Session meldet ihren ersten Status, auch ohne Wechsel. */
  announce(): void
}

interface SessionEventSources {
  /** Der Sink; ohne ihn meldet die Quelle nichts. */
  sink: Pick<EventSink, 'publish'> | undefined
  /**
   * Die offenen Umgebungen mit ihren Worktrees. Zu welcher eine CLI-Session gehört, entscheidet dieselbe Regel wie in
   * der Liste der Sessions (`environmentOfCwd` in `session-list.ts`).
   */
  environments(): readonly EnvironmentFolders[]
  /** Die Kennungen im Register der nativen Sessions (`claudeIds`); für sie zählt nur die native Seite (Q11). */
  cliIgnores?: (() => readonly SessionId[]) | undefined
}

export function createSessionEvents({ sink, environments, cliIgnores }: SessionEventSources): SessionEventSource {
  // Je Ereignis ein Ausgang zum Sink. Ein optionales Feld ohne Wert lassen die Aufrufer aus (`...(x !== undefined &&
  // { x })`), statt `undefined` mitzugeben: So steht es auch im Journal.
  function status(payload: PayloadOf<'session.status-changed'>): void {
    sink?.publish('session.status-changed', payload)
  }

  function ended(payload: PayloadOf<'session.ended'>): void {
    sink?.publish('session.ended', payload)
  }

  function finished(payload: PayloadOf<'session.run-finished'>): void {
    sink?.publish('session.run-finished', payload)
  }

  function watchNative(entry: NativeOrigin, from: 'now' | 'announce' = 'now'): NativeWatch {
    const current = () => entry.conversation.snapshot
    let last: SessionStatus = nativeStatus(current())
    let run = current().lastRun?.runId
    let silent = from === 'announce'
    // Zwei gleiche Werte nacheinander melden nichts; `interrupting` und `reconnecting` zählen wie in `nativeStatus`.
    function report(always: boolean) {
      const state = current()
      const now = nativeStatus(state)
      const origin = { sessionId: state.sessionId, kind: 'native', provider: state.providerId } as const
      // Ein neuer `lastRun` heißt: ein Lauf ging zu Ende. Das kommt vor dem Status, den er hinterlässt (03).
      const { lastRun } = state
      if (lastRun && lastRun.runId !== run)
        finished({ ...origin, environment: entry.environment, result: lastRun.result.kind })
      run = lastRun?.runId
      if (now === last && !always) return
      last = now
      if (now === 'ended') return ended(origin)
      const parent = entry.parentLink?.sessionId
      status({ ...origin, status: now, environment: entry.environment, ...(parent !== undefined && { parent }) })
    }
    return {
      changed: () => silent || report(false),
      announce() {
        silent = false
        report(true)
      }
    }
  }

  return {
    watchNative,
    cliChanged(change, cwd) {
      if (cliIgnores?.().includes(change.sessionId)) return
      const origin = { sessionId: change.sessionId, kind: 'cli', provider: CLI_PROVIDER } as const
      if (change.kind === 'ended') return ended(origin)
      const environment = cwd === undefined ? undefined : environmentOfCwd(cwd, environments())
      status({ ...origin, status: change.status, ...(environment !== undefined && { environment }) })
    }
  }
}
