/**
 * Ob ein Pfad in Minimaps Datenordner liegt und für den Aufrufer zu ist (agenten-zugriff/65, E278): die eine
 * Entscheidung dafür. Drei Ausnahmen, eine geschlossene Liste: der Besitzer, der Ordner der Sandboxes und, nur für den
 * Werkzeugsatz „extensions“, der Ordner der einen Erweiterung, die er baut. Ist `extensions/<id>` selbst die Umgebung,
 * bleibt er für jeden anderen zu (E283).
 *
 * Verglichen wird wie im Dateisystem: an den Kennungen der Ordner (`ports/real-places.ts`), nicht an der Schreibung.
 * Nur was es noch nicht gibt, hat keine; dort zählt der Name, im Zweifel als gesperrt.
 *
 * Daneben steht die zweite Frage: Enthält eine Datei Zugangsdaten (agenten-zugriff/73, E331)? Welche das sind, sagt die
 * Liste des Nutzers, bei jeder Frage neu gelesen (`credentials.ts`). Hier hat nur der Besitzer eine Ausnahme.
 */
import { basename, dirname, join } from 'node:path'
import { outsideGitFolder } from '../../shared/git/explore'
import { isOwner } from '../../shared/agent-api/caller'
import type { CredentialFiles } from '../../shared/credential-files'
import { containsPath, entryInside, samePath, type PathPlatform } from '../../shared/path-containment'
import { confirmedFinds } from './confirmed-finds'
import type { ClosedOptions, DataFolder, PathCaller } from '../ports/data-folder'
import type { RealPlace, RealPlaces } from '../ports/real-places'
import { credentialRule } from './credentials'
import { namedIn } from './named'
import { viewOf } from './view'

interface DataFolderParts {
  places: RealPlaces
  platform: PathPlatform
  /** Die Dateien der persönlichen Whiteboards im Datenordner; ihre Sicherungen beginnen mit demselben Namen. */
  personalFiles: readonly string[]
  /** Der Datenordner der laufenden App (`userData`). */
  folder: string
  /** Der Ordner der Sandboxes (`SandboxPlace.root`), im Datenordner oder daneben. */
  sandboxes: string
  /** Welche Dateien Zugangsdaten enthalten, wie es jetzt gespeichert ist; unlesbar heißt: die Vorgabe. */
  credentialFiles(): CredentialFiles
}

/** Die Whiteboards, die nur der Nutzer sieht: Ordner, Index und Ansichten; eine Sicherung hängt ihren Namen an. */
const PERSONAL_FOLDER = 'whiteboards'

/** Namen, unter denen Windows etwas anderes öffnet: ein Datenstrom, ein Punkt oder Leerzeichen am Ende. */
const UNCLEAR_NAME = /:|[ .]$/

/** Ein einzelner Name, kein Weg zu einem anderen Ordner. */
const SINGLE_NAME = /^(?!\.{1,2}$)[^/\\]+$/

/** Die letzten `count` Namen eines aufgelösten Pfads. */
const lastNames = (path: string, count: number): string[] =>
  count === 0
    ? []
    : path
        .split(/[\\/]/)
        .filter((name) => name !== '')
        .slice(-count)

export function createDataFolder({
  places,
  platform,
  folder,
  sandboxes,
  personalFiles,
  credentialFiles
}: DataFolderParts): DataFolder {
  /** Ein Name, wie ihn das Dateisystem meist vergleicht; nur für Namen, zu denen es keine Kennung gibt. */
  const plain = (name: string): string =>
    platform === 'posix' ? name : (platform === 'darwin' ? name.normalize('NFC') : name).toLowerCase()

  const isUnclear = (name: string): boolean => platform === 'win32' && UNCLEAR_NAME.test(name)

  /** Wo ein Ordner der App liegt; sobald es ihn gibt, bleibt die Antwort für diesen Lauf. */
  function settled(path: string): () => Promise<RealPlace | undefined> {
    let known: RealPlace | undefined
    return async () => {
      if (known) return known
      const place = await places.placeOf(path)
      if (place?.missing === 0) known = place
      return place
    }
  }
  const dataPlace = settled(folder)
  const sandboxPlace = settled(sandboxes)

  /** Liegt `place` in `outer` oder ist es? Gibt es `outer` noch nicht, zählt der Name ohne Groß und klein. */
  function within(place: RealPlace, outer: RealPlace): boolean {
    const [id] = outer.ids
    if (outer.missing === 0 && id !== undefined && place.ids.includes(id)) return true
    return containsPath(plain(outer.path), plain(place.path), platform)
  }

  /**
   * Der Ordner, der dem Aufrufer im Datenordner offen steht, außer den Sandboxes. Er steht mit genau diesem Namen in
   * `extensions/` und ist nie ein Verweis, auch kein Ordner darüber: Sonst führte `.minimap/extensions/<id>` einer
   * Umgebung in eine andere installierte Erweiterung.
   */
  async function ownFolder(caller: PathCaller, data: RealPlace): Promise<RealPlace | undefined> {
    if (caller.kind !== 'extension-tools') return undefined
    if (!samePath(dirname(caller.folder), join(folder, 'extensions'), platform)) return undefined
    const own = await places.placeOf(caller.folder)
    const straight = join(data.path, 'extensions', basename(caller.folder))
    return own && samePath(own.path, straight, platform) ? own : undefined
  }

  async function closed(
    path: string,
    caller: PathCaller,
    options: ClosedOptions = {},
    projectFiles = false
  ): Promise<boolean> {
    if (isOwner(caller)) return false
    const [place, data, sandbox] = await Promise.all([
      places.placeOf(path, { follow: options.follow ?? true }),
      dataPlace(),
      sandboxPlace()
    ])
    if (!place || !data) return true
    if (projectFiles && (!outsideGitFolder(path) || !outsideGitFolder(place.path))) return true
    if (options.tree && within(data, place)) return true
    if (!within(place, data)) return lastNames(place.path, place.missing).some(isUnclear)
    if (sandbox && within(place, sandbox)) return false
    const own = await ownFolder(caller, data)
    return !(own && within(place, own))
  }

  async function closedUnder(root: string, caller: PathCaller): Promise<(entry: string) => boolean> {
    if (isOwner(caller)) return () => false
    const [place, data, sandbox] = await Promise.all([places.placeOf(root), dataPlace(), sandboxPlace()])
    if (!place || !data) return () => true
    if (sandbox && within(place, sandbox)) return () => false
    const inside = within(place, data)
    if (!inside && !within(data, place)) return () => false
    /** Wo `target` unter `root` liegt; nichts, wenn es nicht darunter liegt. */
    const under = (target: RealPlace | undefined): string | undefined =>
      target && entryInside(place.path, target.path, platform)
    const [dataEntry, sandboxEntry] = [inside ? '' : under(data), under(sandbox)].map((entry) => entry && plain(entry))
    // Derselbe Ordner unter einem Pfad, der sich nicht vergleichen lässt (ein zweites Laufwerk): lieber nichts.
    if (dataEntry === undefined) return () => true
    const isIn = (entry: string, outer: string | undefined): boolean =>
      outer !== undefined && (outer === '' || entry === outer || entry.startsWith(`${outer}/`))
    return (entry) => isIn(plain(entry), dataEntry) && !isIn(plain(entry), sandboxEntry)
  }

  async function namedUnder(roots: readonly string[], caller: PathCaller): Promise<(text: string) => boolean> {
    if (isOwner(caller)) return () => false
    const [data, sandbox, ...under] = await Promise.all([
      dataPlace(),
      sandboxPlace(),
      ...[...new Set(roots)].map((root) => places.placeOf(root))
    ])
    // Wie `closed`: Steht der Datenordner nicht fest, ist jeder Pfad zu.
    if (!data) return (text) => /[\\/]/.test(text)
    const inside = (outer: RealPlace | undefined, inner: RealPlace | undefined): string[] => {
      const entry = outer && inner && entryInside(outer.path, inner.path, platform)
      return entry ? [entry] : []
    }
    const open = [sandbox, await ownFolder(caller, data)].flatMap((place) => inside(data, place))
    return namedIn({ full: [folder, data.path], entries: under.flatMap((root) => inside(root, data)), open }, plain)
  }

  const rule: DataFolder = {
    closed,
    ...credentialRule(places, credentialFiles),
    closedUnder,
    confirmedFinds,
    namedIn: namedUnder,
    async closedInRepository(mainFolder, path, caller) {
      const full = join(mainFolder, path)
      // Git führt auch den Verweis selbst, und sein Inhalt nennt das Ziel: Beides zählt.
      return (await closed(full, caller)) || closed(full, caller, { follow: false })
    },
    async closedInRepositoryFolder(mainFolder, folder, caller) {
      if (isOwner(caller)) return () => false
      const full = join(mainFolder, folder)
      const [under, links] = await Promise.all([closedUnder(full, caller), places.linksIn(full)])
      const looked = (name: string): Promise<boolean> => rule.closedInRepository(full, name, caller)
      // Den eigenen Ordner von „extensions“ kennt nur der einzelne Blick.
      if (!links || caller.kind === 'extension-tools' || folder.split('/').some(isUnclear)) return looked
      const linked = new Set(links.map(plain))
      // Ein Verweis zählt auch an seinem Ziel.
      const alone = (name: string): boolean => linked.has(plain(name)) || !SINGLE_NAME.test(name) || isUnclear(name)
      return (name) => (alone(name) ? looked(name) : under(name))
    },
    async personalWhiteboard(path) {
      const [place, data] = await Promise.all([places.placeOf(path), dataPlace()])
      if (!place || !data) return true
      if (!within(place, data)) return false
      const [id] = data.ids
      const above = id === undefined ? -1 : place.ids.indexOf(id)
      const depth =
        above >= 0 ? above + place.missing : (entryInside(data.path, place.path, platform) ?? '').split('/').length
      const [first] = lastNames(place.path, depth).map((name) => plain(name))
      if (first === undefined) return false
      return first === PERSONAL_FOLDER || personalFiles.some((file) => first.startsWith(file))
    },
    view: (files, caller) => (isOwner(caller) ? files : viewOf(files, rule, caller))
  }
  // Die Dateioperationen kennen keine Git-internen Dateien. Andere Dienste wie Git selbst
  // lesen ihre Metadaten weiterhin über ihren eigenen Port.
  const explorer: DataFolder = {
    ...rule,
    closed: (path, caller, options) => closed(path, caller, options, true),
    async closedUnder(root, caller) {
      const under = await closedUnder(root, caller)
      if (isOwner(caller)) return under
      const place = await places.placeOf(root)
      if (!place || !outsideGitFolder(place.path)) return () => true
      return (entry) => !outsideGitFolder(entry) || under(entry)
    },
    view: (files, caller) => (isOwner(caller) ? files : viewOf(files, explorer, caller))
  }
  return { ...rule, explorer }
}
