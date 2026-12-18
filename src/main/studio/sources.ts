/**
 * Was die Browser-Tabs des Studios über die registrierten Quellen wissen müssen
 * (design-studio/11): ob eine Dev-Herkunft ausdrücklich registriert ist (ein
 * Prototyp dieser Umgebung nennt sie, „Dev-URL hinzufügen“ aus Ticket 08) und
 * wogegen eine Dateiquelle aufgelöst wird (S12: Arbeitsordner der zugeordneten
 * Session, sonst Ordner des Fensters).
 */
import { childEntry, type AbsolutePath } from '../../shared/brands'
import { sessionByAnyId, type Session } from '../../shared/session'
import { readPrototypeText } from '../../shared/studio/prototype-file'
import { fileSourceRoot, type SourceRoot } from '../../shared/studio/source-root'
import type { PrototypeSource } from '../../shared/studio/source'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { StudioAssignments } from './assignments'
import { PROTOTYPES_FOLDER, prototypeEntry } from './read'

/** So viele Prototyp-Dateien sieht die Suche nach einer Herkunft höchstens durch. */
const MAX_PROTOTYPES = 500

type UrlSource = Extract<PrototypeSource, { kind: 'url' }>

export interface StudioSources {
  /** Die registrierte Dev-Herkunft mit ihrem HMR-Port, oder `undefined`, wenn kein Prototyp sie nennt. */
  registeredOrigin(environment: AbsolutePath, origin: string): Promise<{ hmrPort?: number } | undefined>
  /**
   * Die Wurzel einer Dateiquelle des Prototyps (S12); ohne Prototyp oder Session der Ordner des
   * Fensters. Die eine Regel für die Browser-Tabs und `studio.resolveSource`.
   */
  fileRoot(environment: AbsolutePath, prototypeId: string | undefined): Promise<SourceRoot>
}

interface StudioSourcesParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  assignments: Pick<StudioAssignments, 'of'>
  sessionsOf(environment: AbsolutePath): Promise<Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>[]>
}

export function createStudioSources({ files, assignments, sessionsOf }: StudioSourcesParts): StudioSources {
  /** Die Dev-URLs der gültigen Prototypen der Umgebung; eine Datei, die ausfällt, zählt nicht. */
  async function urlSources(environment: AbsolutePath): Promise<UrlSource[]> {
    const listed = await files.list(environment, PROTOTYPES_FOLDER)
    if ('reason' in listed) return []
    const names = listed
      .filter(({ kind, name }) => kind === 'file' && /^pr-.+\.json$/u.test(name))
      .map(({ name }) => name)
      .slice(0, MAX_PROTOTYPES)
    const found: UrlSource[] = []
    for (const name of names) {
      const entry = childEntry(PROTOTYPES_FOLDER, name)
      const read = entry && (await files.readText(environment, entry))
      if (!read || 'reason' in read) continue
      const parsed = readPrototypeText(read.text)
      if ('kind' in parsed && parsed.kind === 'ok' && parsed.prototype.source?.kind === 'url')
        found.push(parsed.prototype.source)
    }
    return found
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
    }
  }
}
