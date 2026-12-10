/**
 * Baustein „Beenden“: lässt eine Session im Hintergrund mit `claude stop`
 * aufhören. Die Unterhaltung bleibt. `claude attach` weckt eine gestoppte
 * Session wieder auf. Darum trennt die App erst ihr eigenes `attach` und hängt
 * sich währenddessen nicht neu an.
 */
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { Failed } from '../../shared/failure'
import type { StopPhase } from '../../shared/session-progress'
import { messages } from '../../shared/i18n/current'
import { timeOperation } from '../../shared/util/timing'
import type { ClaudeCli } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { ListedNow } from '../sessions/activity'
import { closeTerminal, hasTerminalWork } from '../terminal/terminals'

export interface StopDependencies {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'stop'>
  /** Fragt dafür neu ab. `undefined`: Die Session läuft nicht. */
  listedNow(sessionId: string): Promise<ListedNow | undefined>
  /** Beginnt die Abfrage erst jetzt, auch wenn gerade eine ältere läuft. */
  listedAfresh(sessionId: string): Promise<ListedNow | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: string): Promise<string | undefined>
  /** Meldet jedem Fenster den neuen Stand und wartet, bis er abgeschickt ist. */
  pushNow(): Promise<void>
  /** Der Ort gilt erst wieder nach einer neuen Abfrage. */
  forgetLocation(sessionId: string): void
  schedulePush(): void
}

/** Die Sessions, die gerade beendet werden. */
const stopping = new Map<string, Promise<boolean>>()
/** Je Session, wie oft ein Beenden begonnen hat. */
const rounds = new Map<string, number>()

export function isStopping(sessionId: string): boolean {
  return stopping.has(sessionId)
}

/** Ob gerade irgendeine Session beendet wird; dann wartet das Beenden der App darauf (app-rahmen/37). */
export function anyStopping(): boolean {
  return stopping.size > 0
}

/** Wartet auf jedes laufende Beenden. `false`: Mindestens eines ist gescheitert. */
export async function stopsSucceeded(): Promise<boolean> {
  const results = await Promise.allSettled(stopping.values())
  return results.every(({ status }) => status === 'fulfilled')
}

/**
 * Führt `query` so aus, dass kein Beenden der Session dazwischenkommt: Ein
 * Ergebnis von davor könnte sie noch als laufend nennen.
 */
export async function undisturbedByStop<T>(sessionId: string, query: () => Promise<T>): Promise<T> {
  for (;;) {
    // Ob es gelingt, zeigt erst die Abfrage danach.
    await stopping.get(sessionId)?.catch(() => {})
    const round = rounds.get(sessionId)
    const result = await query()
    if (!stopping.has(sessionId) && rounds.get(sessionId) === round) return result
  }
}

/**
 * Die laufende Session, mit der ID, unter der sie jetzt läuft. Nach `/bg` ist
 * das eine neue; die Liste eines Fensters kann dafür noch zu alt sein.
 * `undefined`: Sie läuft nicht.
 */
export async function runningOf(
  { listedNow, listedAfresh, continuationOf }: StopDependencies,
  sessionId: string,
  fresh = false
): Promise<(ListedNow & { id: string }) | undefined> {
  const list = fresh ? listedAfresh : listedNow
  const seen = new Set<string>()
  let current: string | undefined = sessionId
  while (current && !seen.has(current)) {
    seen.add(current)
    const listed = await list(current)
    if (listed) return { ...listed, id: current }
    current = await continuationOf(current)
  }
  return undefined
}

/**
 * Beendet die Session, die unter genau dieser ID läuft. `false`: Die geprüfte
 * ID läuft nicht mehr. Scheitert das Beenden, schlägt das Promise fehl.
 */
export function stopRunning(
  deps: StopDependencies,
  sessionId: string,
  progress: (phase: StopPhase) => void = () => {},
  justChecked?: ListedNow
): Promise<boolean> {
  const current = stopping.get(sessionId)
  if (current) return current
  // Der Eintrag entsteht ohne Warten: So kommt kein Anhängen dazwischen.
  const result = Promise.resolve()
    .then(() => halt(deps, sessionId, progress, justChecked))
    .finally(() => {
      stopping.delete(sessionId)
      deps.forgetLocation(sessionId)
      deps.schedulePush()
    })
  stopping.set(sessionId, result)
  rounds.set(sessionId, (rounds.get(sessionId) ?? 0) + 1)
  return result
}

async function halt(
  deps: StopDependencies,
  sessionId: string,
  progress: (phase: StopPhase) => void,
  justChecked: ListedNow | undefined
): Promise<boolean> {
  let listed = justChecked
  // Ohne Attach kann `stop` direkt auf die frische Abfrage folgen. Nach einem
  // Trennen wird der Ort erneut abgefragt, damit kein alter Stand gilt.
  if (listed?.location !== 'background' || !listed.attachId || hasTerminalWork(sessionId)) {
    progress('disconnecting')
    await timeOperation('sessions:stop.detach', async () => {
      await deps.pushNow()
      await closeTerminal(sessionId)
    })
    progress('verifying')
    listed = await timeOperation('sessions:stop.verify', () => deps.listedAfresh(sessionId))
  }
  if (!listed) return false
  const { location, attachId } = listed
  // Nur im Hintergrund. Eine Session in einem Terminal beendet die App nie.
  if (location !== 'background' || !attachId) {
    throw new Failed('elsewhere', messages().failures.common.notInBackground)
  }
  progress('stopping')
  const { stdout, stderr, exitCode } = await timeOperation('sessions:stop.cli', () => deps.cli.stop(attachId))
  if (exitCode !== 0) {
    // Farben und andere Steuerfolgen gehören nicht in die Meldung (B11).
    const output = stripVTControlCharacters(`${stderr}${stdout}`).trim()
    throw new Failed('cli-failed', `${messages().failures.common.commandFailed('claude stop', exitCode)}\n${output}`)
  }
  return true
}
