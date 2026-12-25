/** Der Ordner der Release-Dateien, `<Basisordner>/releases/plan/` (Festlegung 4), und das Lesen seiner Dateien. */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { MAX_RELEASE_BYTES, type ReleaseFile, type ReleaseFolder } from '../../shared/releases/change'
import { readRelease } from '../../shared/releases/read'
import { isReleaseVersion, versionOfFile } from '../../shared/releases/version'
import { compareText } from '../../shared/util/compare'
import { compareVersions } from '../../shared/util/semver'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

/** So viele Dateien liest die App höchstens: die größten Versionen, und nur wenn Platz bleibt, die ohne Version im Namen. */
const MAX_RELEASES = 500
/** So viele zugleich. */
const PARALLEL_READS = 32

const SUFFIX = '.md'

/** Der Ordner zum Basisordner `root`; `undefined`, wenn dieser kein Pfad in der Umgebung ist. */
export function planFolder(root: string): EntryPath | undefined {
  const base = relativePath(root)
  return base === undefined ? undefined : childEntry(base, 'releases', 'plan')
}

/** Die Dateien, die gelesen werden, nach SemVer; was keine Version im Namen trägt, steht danach. */
function chosen(names: readonly string[]): string[] {
  const versions = names.filter((name) => isReleaseVersion(versionOfFile(name)))
  const others = names.filter((name) => !versions.includes(name)).sort(compareText)
  const kept = versions.sort((a, b) => compareVersions(versionOfFile(a), versionOfFile(b))).slice(-MAX_RELEASES)
  return [...kept, ...others.slice(0, MAX_RELEASES - kept.length)]
}

async function readFile(
  files: Pick<EnvironmentFiles, 'readText'>,
  environment: AbsolutePath,
  path: EntryPath,
  fileName: string
): Promise<ReleaseFile> {
  const found = await files.readText(environment, path, { maxBytes: MAX_RELEASE_BYTES })
  return 'reason' in found
    ? { fileName, path, hash: null, read: readRelease(fileName, undefined) }
    : { fileName, path, hash: found.version, read: readRelease(fileName, found.text) }
}

/** Alle Release-Dateien; ein fehlender Ordner ergibt eine leere Liste. */
export async function readReleases(
  files: Pick<EnvironmentFiles, 'list' | 'readText'>,
  environment: AbsolutePath,
  folder: EntryPath | undefined
): Promise<ReleaseFolder> {
  if (folder === undefined) return { files: [], problem: 'outside' }
  const listed = await files.list(environment, folder)
  if ('reason' in listed) {
    if (listed.reason === 'missing') return { files: [], problem: null }
    return { files: [], problem: listed.reason === 'outside' ? 'outside' : 'unreadable' }
  }
  const found = listed
    .filter(({ name, kind }) => (kind === 'file' || kind === 'link') && !name.startsWith('.') && name.endsWith(SUFFIX))
    .map(({ name }) => name)
  const names = chosen(found)
  const read: ReleaseFile[] = []
  for (let next = 0; next < names.length; next += PARALLEL_READS) {
    const batch = names.slice(next, next + PARALLEL_READS).map((name) => {
      const path = childEntry(folder, name)
      return path === undefined ? [] : [readFile(files, environment, path, name)]
    })
    read.push(...(await Promise.all(batch.flat())))
  }
  return { files: read, problem: names.length < found.length ? 'truncated' : null }
}
