/**
 * Prototypen und Designsysteme im Hauptprozess (design-systems/04, D9, D11,
 * D22, D28): welcher Standard ein neuer Prototyp bekommt, welche Datei unter
 * `prototypes/` ein Designsystem ist und in welchem Worktree seine Session
 * arbeitet. Gelesen wird nur der Ordner des Fensters (S8).
 */
import * as v from 'valibot'
import { childEntry, type AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { designSystemRecordOf } from '../../shared/studio/design-system-link'
import type { DesignSystemLink, Prototype } from '../../shared/studio/prototype-file'
import type { PrototypeSource } from '../../shared/studio/source'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignSettings } from './design-systems-default'
import { DESIGN_SYSTEMS_FOLDER, type WorktreeOf } from './design-systems-read'
import { readPrototypes } from './read'
import type { StudioSources } from './sources'

/** Der Arbeitsordner einer Session kommt aus ihren gespeicherten Angaben (`Session.worktree`). */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

/**
 * Die Verknüpfung eines neuen Prototyps (D11): der Standard aus
 * `design-systems.json`, ohne Hash (D28), wenn sein Ordner da ist. Nur ein
 * Prototyp ohne Quelle ist neu (seine Session schreibt die Datei erst); eine
 * vorhandene Datei, die der Nutzer als Prototyp öffnet (Explorer,
 * Clickdummy), und eine Dev-URL bleiben ohne (D37): Minimap schreibt keinen
 * Token-Block ungefragt in sie. Ohne Standard bleibt jeder Prototyp ohne.
 */
export async function defaultLinkFor(
  files: Pick<EnvironmentFiles, 'readText' | 'kind'>,
  environment: AbsolutePath,
  source: PrototypeSource | null
): Promise<DesignSystemLink | undefined> {
  if (source !== null) return undefined
  const { default: id } = await readDesignSettings(files, environment)
  const folder = id === null ? undefined : childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!id || !folder || (await files.kind(environment, folder)) !== 'folder') return undefined
  return { id, guidanceHash: null }
}

/**
 * Der Hash der Leitlinien, mit denen die Fassung unter `path` entstand (D38): Die Ideen liest der Assistent
 * (`ideaGuidanceHash` in `src/main/studio-assistants`), das Studio kennt ihn nicht (erweiterungen/30).
 */
export type GuidanceOf = (
  files: Pick<EnvironmentFiles, 'readText'>,
  root: AbsolutePath,
  path: string,
  designSystem: string
) => Promise<string | null>

/**
 * Die Verknüpfung einer Fassung der Ideation (design-systems/11, D19): mit dem
 * gewählten Designsystem und dem Hash der Leitlinien, nach denen sie entstand
 * (D38), sonst ohne Hash (D28); `null` („Keins“) mit keinem, nie still mit
 * dem Standard. Gibt es das gewählte nicht, `missing`. Eine Dev-URL bleibt
 * ohne (D11).
 */
export async function chosenLinkFor(
  files: Pick<EnvironmentFiles, 'kind' | 'readText'>,
  environment: AbsolutePath,
  source: PrototypeSource | null,
  chosen: string | null,
  guidanceOf: GuidanceOf
): Promise<{ link?: DesignSystemLink } | Refused<'missing'>> {
  if (chosen === null || source?.kind === 'url') return {}
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, chosen)
  if (!folder || (await files.kind(environment, folder)) !== 'folder') return { reason: 'missing' }
  const guidanceHash = source ? await guidanceOf(files, environment, source.path, chosen) : null
  return { link: { id: chosen, guidanceHash } }
}

/** Die Datei des Designsystems `designSystem` unter `prototypes/`, wenn es eine gibt. */
export async function findDesignSystemRecord(
  files: Pick<EnvironmentFiles, 'list' | 'readText'>,
  environment: AbsolutePath,
  designSystem: string
): Promise<Prototype | undefined> {
  return designSystemRecordOf(await readPrototypes(files, environment), designSystem)
}

interface WorktreeParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  sources: Pick<StudioSources, 'fileRoot'>
}

/**
 * Der Worktree der Session eines Designsystems (D22, S12): seine Datei unter
 * `prototypes/`, deren zugeordnete Session und deren Arbeitsordner. Ohne
 * Datei, ohne Session oder ohne Worktree `undefined`.
 */
export function createDesignSystemWorktrees({ files, sources }: WorktreeParts): WorktreeOf {
  return async (environment, designSystem) => {
    const record = await findDesignSystemRecord(files, environment, designSystem)
    if (!record) return undefined
    const { root, where } = await sources.fileRoot(environment, record.id)
    const folder = v.safeParse(rootSchema, root)
    return where === 'session' && folder.success ? folder.output : undefined
  }
}
