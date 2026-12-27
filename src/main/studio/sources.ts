/**
 * Was die Browser-Tabs des Studios über die registrierten Quellen wissen müssen
 * (design-studio/11): ob eine Dev-Herkunft ausdrücklich registriert ist (ein
 * Prototyp dieser Umgebung nennt sie, „Dev-URL hinzufügen“ aus Ticket 08) und
 * wogegen eine Dateiquelle aufgelöst wird (S12: Arbeitsordner der zugeordneten
 * Session, sonst Ordner des Fensters). Dazu das Ziel des Dev-Browsers einer Session
 * (agent-driven-interactions/61): nur ein Prototyp aus dem Register, der ihr zugeordnet ist.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { sessionByAnyId, type Session } from '../../shared/session'
import { readPrototypeText } from '../../shared/studio/prototype-file'
import { fileSourceRoot, type SourceRoot } from '../../shared/studio/source-root'
import type { PrototypeSource } from '../../shared/studio/source'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { StudioAssignments } from '../ports/studio-profile'
import { prototypeEntry, readPrototypes } from './read'

/** So viele zugeordnete Prototypen sieht die Suche nach dem Ziel einer Session höchstens durch. */
const MAX_PROTOTYPES = 500

type UrlSource = Extract<PrototypeSource, { kind: 'url' }>

/** Das Ziel des Dev-Browsers: ein registrierter Prototyp mit Quelle. */
export interface DevTarget {
  prototypeId: string
  source: PrototypeSource
}

/**
 * Warum es kein Ziel gibt: kein Prototyp der Session mit Quelle, mehrere ohne Wahl, oder der gewählte gehört
 * einer anderen Session.
 */
type DevTargetReason = 'no-prototype' | 'ambiguous-prototype' | 'foreign-session'

export interface StudioSources {
  /** Die registrierte Dev-Herkunft mit ihrem HMR-Port, oder `undefined`, wenn kein Prototyp sie nennt. */
  registeredOrigin(environment: AbsolutePath, origin: string): Promise<{ hmrPort?: number } | undefined>
  /**
   * Die Wurzel einer Dateiquelle des Prototyps (S12); ohne Prototyp oder Session der Ordner des
   * Fensters. Die eine Regel für die Browser-Tabs und `studio.resolveSource`.
   */
  fileRoot(environment: AbsolutePath, prototypeId: string | undefined): Promise<SourceRoot>
  /**
   * Das Ziel des Dev-Browsers der Session: ohne `requested` ihr einziger zugeordneter Prototyp mit Quelle,
   * sonst genau der genannte, wenn er ihr zugeordnet ist. Nie eine Adresse oder ein Pfad von außen.
   */
  sessionTarget(
    environment: AbsolutePath,
    session: SessionId,
    requested?: string
  ): Promise<DevTarget | Refused<DevTargetReason>>
}

interface StudioSourcesParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  assignments: Pick<StudioAssignments, 'of'>
  sessionsOf(environment: AbsolutePath): Promise<Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>[]>
}

export function createStudioSources({ files, assignments, sessionsOf }: StudioSourcesParts): StudioSources {
  /** Die Dev-URLs der gültigen Prototypen der Umgebung; eine Datei, die ausfällt, zählt nicht. */
  async function urlSources(environment: AbsolutePath): Promise<UrlSource[]> {
    return (await readPrototypes(files, environment)).flatMap(({ source }) => (source?.kind === 'url' ? [source] : []))
  }

  /** Die Quelle des Prototyps laut seiner Datei; ohne lesbare Datei oder Quelle keine. */
  async function sourceOf(environment: AbsolutePath, id: string): Promise<PrototypeSource | undefined> {
    const entry = prototypeEntry(id)
    const read = entry && (await files.readText(environment, entry))
    if (!read || 'reason' in read) return undefined
    const parsed = readPrototypeText(read.text)
    return 'kind' in parsed && parsed.kind === 'ok' ? (parsed.prototype.source ?? undefined) : undefined
  }

  /** Die Kennungen derselben Session: nach `/bg` läuft sie unter einer neuen ID weiter. */
  async function idsOf(environment: AbsolutePath, session: SessionId): Promise<SessionId[]> {
    const known = sessionByAnyId(await sessionsOf(environment), session)
    return known ? [known.id, ...(known.replaces ?? [])] : [session]
  }

  return {
    async registeredOrigin(environment, origin) {
      const matching = (await urlSources(environment)).filter((source) => source.origin === origin)
      if (!matching.length) return undefined
      const hmr = matching.find((source) => source.hmr_port !== undefined)?.hmr_port
      return hmr === undefined ? {} : { hmrPort: hmr }
    },
    async fileRoot(environment, prototypeId) {
      const assigned = prototypeId && prototypeEntry(prototypeId) ? assignments.of(environment)[prototypeId] : undefined
      // Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter.
      const session = assigned && sessionByAnyId(await sessionsOf(environment), assigned)
      return fileSourceRoot(environment, session || undefined)
    },
    async sessionTarget(environment, session, requested) {
      const assigned = assignments.of(environment)
      const own = await idsOf(environment, session)
      const mine = (id: string): boolean => own.includes(assigned[id]!)
      if (requested !== undefined) {
        if (!Object.hasOwn(assigned, requested)) return { reason: 'no-prototype' }
        if (!mine(requested)) return { reason: 'foreign-session' }
        const source = await sourceOf(environment, requested)
        return source ? { prototypeId: requested, source } : { reason: 'no-prototype' }
      }
      const found: DevTarget[] = []
      for (const id of Object.keys(assigned).filter(mine).slice(0, MAX_PROTOTYPES)) {
        const source = await sourceOf(environment, id)
        if (source) found.push({ prototypeId: id, source })
      }
      if (found.length > 1) return { reason: 'ambiguous-prototype' }
      return found[0] ?? { reason: 'no-prototype' }
    }
  }
}
