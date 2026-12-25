/**
 * Die Läufe der Agenten aus Sicht der Interaktionsseiten (agenten-zugriff/27): Seit sie ihre Werkzeuge am Server
 * `minimap` haben, sagt das Token je Session, wer verbunden ist (`SessionTokens.runs`).
 */
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import { LIST_WAIT_MS } from '../../../../shared/agent-api/door-list'
import { sameFolder, type PathPlatform } from '../../../../shared/path-containment'
import type { LiveRun } from '../../../agent-api'
import type { InteractionCaller } from '../../../ports/interaction-controller'

/**
 * So lange gilt eine Session im Hintergrund nach ihrer letzten Frage als verbunden: Ihr Server fragt spätestens nach
 * `LIST_WAIT_MS` wieder nach der Liste.
 */
const CONNECTED_MS = 2 * LIST_WAIT_MS

interface RunSources {
  runs: () => readonly LiveRun[]
  /** Sind die Interaktionsseiten für die Umgebung an? */
  enabled(environment: AbsolutePath): boolean
  platform: PathPlatform
  now(): number
}

export function interactionRuns({ runs, enabled, platform, now }: RunSources) {
  return {
    /**
     * Der jüngste Lauf der Session in dieser Umgebung, der die Agenten-API schon fragte, als Aufrufer mit seinem
     * Arbeitsordner: für Anlagen der App in ihrem Namen, etwa einen Studio-Stand zur Entscheidung.
     */
    boundCaller(
      environment: AbsolutePath,
      session: SessionId
    ): { caller: InteractionCaller; root: AbsolutePath } | undefined {
      const own = runs().filter(
        (one) =>
          one.usedAt !== undefined &&
          one.sessionId === session &&
          sameFolder(one.environment, environment, platform) &&
          enabled(one.environment)
      )
      const newest = own.at(-1)
      if (!newest) return undefined
      const { provider, workdir, runId } = newest.run
      const caller = { environmentId: newest.environment, workdir, principal: provider, sessionId: session, runId }
      return { caller, root: workdir }
    },
    /** Wie viele Läufe mit Interaktionsseiten gerade laufen, für die Rückfrage vor dem Abschalten. */
    live: (): number =>
      runs().filter(
        ({ environment, lasting, usedAt = -Infinity }) =>
          enabled(environment) && (!lasting || now() - usedAt < CONNECTED_MS)
      ).length
  }
}
