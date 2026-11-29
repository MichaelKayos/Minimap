/**
 * Baustein „Beenden“: lässt eine Session im Hintergrund mit `claude stop`
 * aufhören. Die Unterhaltung bleibt. `claude attach` weckt eine gestoppte
 * Session wieder auf. Darum trennt die App erst ihr eigenes `attach` und hängt
 * sich währenddessen nicht neu an.
 */
import type { Platform } from './platform'
import type { ListedNow } from './sessions/activity'
import { closeTerminal } from './terminals'

export interface StopDependencies {
  platform: Pick<Platform, 'runClaude'>
  /** Fragt dafür neu ab. `undefined`: Die Session läuft nicht. */
  listedNow(sessionId: string): Promise<ListedNow | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: string): Promise<string | undefined>
  /** Meldet jedem Fenster den neuen Stand und wartet, bis er abgeschickt ist. */
  pushNow(): Promise<void>
  /** Der Ort gilt erst wieder nach einer neuen Abfrage. */
  forgetLocation(sessionId: string): void
  schedulePush(): void
}

/** Die Sessions, die gerade beendet werden. */
const stopping = new Map<string, Promise<void>>()
/** Je Session, wie oft ein Beenden begonnen hat. */
const rounds = new Map<string, number>()

export function isStopping(sessionId: string): boolean {
  return stopping.has(sessionId)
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
export async function undisturbedByStop<T>(
  sessionId: string,
  query: () => Promise<T>
): Promise<T> {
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
  { listedNow, continuationOf }: StopDependencies,
  sessionId: string
): Promise<(ListedNow & { id: string }) | undefined> {
  const seen = new Set<string>()
  let current: string | undefined = sessionId
  while (current && !seen.has(current)) {
    seen.add(current)
    const listed = await listedNow(current)
    if (listed) return { ...listed, id: current }
    current = await continuationOf(current)
  }
  return undefined
}

/**
 * Beendet die Session, die unter genau dieser ID läuft. Läuft sie nicht mehr,
 * trennt die App nur. Scheitert es, schlägt das Promise fehl.
 */
export function stopRunning(deps: StopDependencies, sessionId: string): Promise<void> {
  const current = stopping.get(sessionId)
  if (current) return current
  // Der Eintrag entsteht ohne Warten: So kommt kein Anhängen dazwischen.
  const result = halt(deps, sessionId).finally(() => {
    stopping.delete(sessionId)
    deps.forgetLocation(sessionId)
    deps.schedulePush()
  })
  stopping.set(sessionId, result)
  rounds.set(sessionId, (rounds.get(sessionId) ?? 0) + 1)
  return result
}

async function halt(deps: StopDependencies, sessionId: string): Promise<void> {
  // Erst der neue Stand ohne Ort: Mit dem alten hinge sich ein Fenster gleich
  // nach dem Trennen neu an.
  await deps.pushNow()
  await closeTerminal(sessionId)
  const listed = await deps.listedNow(sessionId)
  if (!listed) return
  const { location, attachId } = listed
  // Nur im Hintergrund. Eine Session in einem Terminal beendet die App nie.
  if (location !== 'background' || !attachId) {
    throw new Error('Die Session läuft nicht im Hintergrund.')
  }
  // Eine kurze ID enthält weder Leerzeichen noch sonstige Sonderzeichen.
  if (!/^[\w-]+$/.test(attachId)) throw new Error(`Unerwartete ID: ${attachId}`)
  const { stdout, stderr, exitCode } = await deps.platform.runClaude(['stop', attachId])
  if (exitCode !== 0) {
    const output = `${stderr}${stdout}`.trim()
    throw new Error(`„claude stop“ ist gescheitert (Exit-Code ${exitCode}).\n${output}`)
  }
}
