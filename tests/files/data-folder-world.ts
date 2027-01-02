/**
 * Eine kleine Welt für die Sperre des Datenordners (agenten-zugriff/65): ein Benutzerordner mit einem Datenordner darin
 * und einer Umgebung in einer von drei Lagen dazu. Was der Test ablegt, trägt einen eindeutigen Namen und Inhalt.
 *
 * Mit `open` ist alles gleich, nur liegt der Datenordner der Regel anderswo: Dieselbe Eingabe trifft dann gewöhnliche
 * Dateien und muss wirken. So belegt eine Abweisung etwas.
 */
import { CREDENTIAL_FILES } from '../../src/shared/credential-files'
import { lstat, mkdir, mkdtemp, readdir, readFile, readlink, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { nodeGitFiles } from '../../src/main/adapters/node-files/git-files'
import { realPlaces } from '../../src/main/adapters/node-files/real-places'
import { environmentFiles } from '../../src/main/adapters/node-files/text-files'
import { pathPlatform } from '../../src/main/adapters/platform'
import { personalFiles } from '../../src/main/adapters/app-data/personal-files'
import { createDataFolder } from '../../src/main/data-folder'
import type { DataFolder, PathCaller } from '../../src/main/ports/data-folder'
import { absolutePath, entryPath, type AbsolutePath, type EntryPath } from '../../src/shared/brands'

/**
 * Wo die Umgebung zum Datenordner liegt: über ihm (`above`), in ihm (`inside`) oder über ihm mit einem Verweis hinein
 * (`link`). `beside`: daneben mit einem Verweis; dort weist schon der Datei-Port ab, was hinausführt.
 */
export const SITUATIONS = ['above', 'inside', 'link'] as const
export type Situation = (typeof SITUATIONS)[number] | 'beside'

/** Der Name des Datenordners; er steht in keiner Antwort. */
export const DATA_NAME = 'minimap-3b8a'
/** Steht im Namen jeder abgelegten Datei, deren Namen der Test wählen kann. */
export const SECRET_NAME = 'geheim-7c1f'
/** Steht im Inhalt jeder abgelegten Datei. */
export const SECRET_TEXT = 'INHALT-9d2e'

type OtherCallers = Exclude<PathCaller['kind'], 'owner'>

/** Je Art von Aufrufer außer dem Besitzer einer; eine neue Art ohne Eintrag scheitert beim Übersetzen. */
const callers: { [Kind in OtherCallers]: (world: { data: string }) => Extract<PathCaller, { kind: string }> } = {
  device: () => ({ kind: 'device' }),
  recipient: () => ({ kind: 'recipient' }),
  extension: () => ({ kind: 'extension' }),
  'minimap-agent': () => ({ kind: 'minimap-agent' }),
  external: () => ({ kind: 'external' }),
  plugin: () => ({ kind: 'plugin' }),
  starter: () => ({ kind: 'starter' }),
  'extension-tools': ({ data }) => ({ kind: 'extension-tools', folder: join(data, 'extensions', 'meine') })
}
export const OTHER_CALLERS = Object.keys(callers) as OtherCallers[]

export interface DataFolderWorld {
  /** Der Ordner, in dem alles liegt. */
  root: string
  /** Minimaps Datenordner, auch in der offenen Welt derselbe Ort. */
  data: AbsolutePath
  sandboxes: AbsolutePath
  environment: AbsolutePath
  rule: DataFolder
  files: typeof environmentFiles
  gitFiles: typeof nodeGitFiles
  /** Der Eintrag der Umgebung, der zur abgelegten Datei `name` führt. */
  entry(name: string): EntryPath
  caller(kind: OtherCallers): PathCaller
  dispose(): Promise<void>
}

/** Ein Verweis auf eine Datei oder einen Ordner; unter Windows geht ohne Rechte nur der Ordner. */
export async function linkTo(target: string, path: string): Promise<void> {
  const folder = (await lstat(target)).isDirectory()
  await symlink(target, path, folder ? (process.platform === 'win32' ? 'junction' : 'dir') : 'file')
}

/**
 * Legt `stored` (Eintrag → Inhalt) in den Datenordner und die Umgebung in Lage `situation` dazu. In der Lage `link`
 * und `beside` ist der erste Name jedes Eintrags ein Verweis, in `above` steht der Datenordner davor. `dataName`: sein
 * Pfad unter dem Benutzerordner, etwa einer mit Leerzeichen wie auf macOS.
 */
export async function dataFolderWorld(
  situation: Situation,
  stored: Readonly<Record<string, string>>,
  {
    open = false,
    beside = {},
    dataName = DATA_NAME,
    credentials = []
  }: {
    open?: boolean
    beside?: Readonly<Record<string, string>>
    dataName?: string
    /** Namen, die zusätzlich zur Vorgabe in der Liste der Zugangsdaten stehen (agenten-zugriff/73). */
    credentials?: readonly string[]
  } = {}
): Promise<DataFolderWorld> {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-datenordner-')))
  const home = join(root, 'home')
  const data = join(home, dataName)
  const sandboxes = join(data, 'Sandboxes')
  const linked = situation === 'link' || situation === 'beside'
  const environment =
    { inside: join(data, 'extensions', 'offen'), beside: join(home, 'projekt') }[String(situation)] ?? home
  const base = linked ? join(data, 'ablage') : situation === 'above' ? data : environment
  await mkdir(environment, { recursive: true })
  await mkdir(join(data, 'extensions'), { recursive: true })
  await mkdir(join(root, 'anderswo'))
  const write = async (folder: string, files: Readonly<Record<string, string>>) => {
    for (const [name, text] of Object.entries(files)) {
      await mkdir(dirname(join(folder, name)), { recursive: true })
      await writeFile(join(folder, name), text)
    }
  }
  await write(base, stored)
  if (linked)
    for (const first of new Set(Object.keys(stored).map((name) => name.split('/')[0] ?? '')))
      await linkTo(join(base, first), join(environment, first))
  await write(environment, beside)
  const elsewhere = join(root, 'anderswo')
  const rule = createDataFolder({
    credentialFiles: () => ({ ...CREDENTIAL_FILES, patterns: [...CREDENTIAL_FILES.patterns, ...credentials] }),
    places: realPlaces,
    platform: pathPlatform,
    personalFiles,
    folder: open ? elsewhere : data,
    sandboxes: open ? join(elsewhere, 'Sandboxes') : sandboxes
  })
  return {
    root,
    data: absolutePath(data),
    sandboxes: absolutePath(sandboxes),
    environment: absolutePath(environment),
    rule,
    files: { ...environmentFiles, dataFolder: rule },
    gitFiles: { ...nodeGitFiles, dataFolder: rule },
    entry: (name) => entryPath(...(situation === 'above' ? dataName.split('/') : []), name),
    caller: (kind) => callers[kind]({ data }),
    dispose: () => rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 })
  }
}

/** Alles unter `folder`: Pfad → Inhalt; Verweise mit ihrem Ziel, ohne ihnen zu folgen. */
export async function contentsOf(folder: string, prefix = ''): Promise<Map<string, string>> {
  const found = new Map<string, string>()
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)
    const name = `${prefix}${entry.name}`
    if (entry.isDirectory()) {
      found.set(`${name}/`, '')
      for (const [inner, text] of await contentsOf(path, `${name}/`)) found.set(inner, text)
    } else found.set(name, entry.isSymbolicLink() ? `-> ${await readlink(path)}` : await readFile(path, 'utf8'))
  }
  return found
}
