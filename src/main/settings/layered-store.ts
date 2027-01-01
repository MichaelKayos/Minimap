/**
 * Der Speicher unter `createSettings`, seit Schlüssel in die Einstellungsschicht umziehen (app-rahmen/120): Umgezogene
 * liest und schreibt er dort unter ihrem neuen Namen, die übrigen in `settings.json`. Fenster, Menüs und Fachmodule sehen
 * weiter eine Liste mit den alten Namen. Eine Änderung, die durch eine andere Tür der Schicht kam, reicht er weiter.
 *
 * Was Rechte trägt (app-rahmen/133), liest er immer frisch und nimmt es nur vom Besitzer. Werte je Ordner setzt er aus den
 * Einträgen im Profil zu dem Objekt zusammen, das die Leser kennen, und schreibt nur Ordner, die sich ändern. Ein Ordner,
 * der daraus verschwindet, behält einen leeren Eintrag: Er hat dann nichts erlaubt, statt wieder zu erben. Ein Ordner, den
 * die Leser nie sahen, etwa weil die Datei gesperrt war, bleibt, wie er ist. Unter Windows heißt ein Ordner hier so, wie
 * er jetzt auf der Platte steht: So sucht ihn das Fenster.
 */
import type { AbsolutePath } from '../../shared/brands'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import { coreSettings } from '../../shared/setting-definitions/core'
import type { SettingReading } from '../../shared/setting-definitions/read'
import type { SettingChange, SettingKey, SettingValues, UnreadableSetting } from '../../shared/settings'
import { maySetRights, type SettingCaller, type SettingsStanding, type SettingsStore } from '../ports/settings-store'
import type { WorktreeLinks } from '../ports/project-places'
import { MOVES, NEW_KEYS, type CoreSettings, type CoreSettingsLayer, type SettingsMove } from './moves'
import type { OllamaServerLists } from './server-lists'
import type { ServerLists } from './stored-server-lists'
import { mainsWithoutEntry, withoutEffect, withWorktrees } from './worktree-values'

type MovedKey = keyof CoreSettings
type FolderKey = 'core.markdownImageAccess' | 'core.agentApiAccess'
type AppKey = Exclude<MovedKey, FolderKey | 'core.ollamaMcpServers' | 'core.ollamaFolderMcpServers'>
type Layer = Pick<
  CoreSettingsLayer,
  | 'current'
  | 'reading'
  | 'ownReadings'
  | 'hasMoved'
  | 'isWithheld'
  | 'hasGaps'
  | 'isBusy'
  | 'assign'
  | 'setNow'
  | 'watch'
>

/** Alter und neuer Name jeder umgezogenen Einstellung, aus allen Schritten; für Neues der Name im Vertrag. */
const namesOf = (target: SettingsMove['target']) =>
  MOVES.filter((step: SettingsMove) => step.target === target).flatMap(({ keys }) => Object.entries(keys))
const APP_NAMES = [...namesOf(undefined), ...Object.entries(NEW_KEYS)] as [SettingKey, AppKey][]
const FOLDER_NAMES = namesOf('folders') as [SettingKey, FolderKey][]
const SERVERS = { ollamaMcpServers: 'app', ollamaFolderMcpServers: 'folders' } as const
type ServerKey = keyof typeof SERVERS

const isServerKey = (key: SettingKey): key is ServerKey => Object.hasOwn(SERVERS, key)
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const stepOf = (key: SettingKey): SettingsMove | undefined => MOVES.find(({ keys }) => Object.hasOwn(keys, key))

/** Ein Objekt je Ordner aus dem, was sich lesen ließ, und die Ordner, bei denen das nicht ging. */
interface Folders {
  readonly own: Readonly<Record<string, unknown>>
  readonly unreadable: readonly string[] | 'all'
}

function foldersIn(readings: ReadonlyMap<AbsolutePath, SettingReading> | { reason: string }): Folders {
  if ('reason' in readings) return { own: {}, unreadable: 'all' }
  const all = [...readings]
  return {
    own: Object.fromEntries(all.flatMap(([folder, { value, invalid }]) => (invalid ? [] : [[folder, value]]))),
    unreadable: all.flatMap(([folder, { invalid }]) => (invalid ? [folder] : []))
  }
}

const serverFolders = ({ lists, unreadable }: ServerLists): Folders => ({
  own: Object.fromEntries([...lists].map(([folder, list]) => [String(folder), list])),
  unreadable: unreadable === 'all' ? 'all' : unreadable.filter((folder) => folder !== null)
})

export function layeredSettings(
  rest: SettingsStore,
  layer: Layer,
  servers: OllamaServerLists,
  worktrees: WorktreeLinks,
  paths: PathPlatform,
  /** Holt den Umzug nach, wenn `settings.json` beim Start gesperrt war; `true`, solange sie es noch ist. */
  isWaiting: () => boolean = () => false
): SettingsStore {
  const appNames = new Map(APP_NAMES)
  const folderNames = new Map(FOLDER_NAMES)
  const oldNames = new Map<string, SettingKey>([...APP_NAMES, ...FOLDER_NAMES].map(([old, key]) => [key, old]))
  /** Der Schlüssel, den `save` gerade setzt: Sein Ereignis erzählt dem Aufrufer nichts Neues. */
  let own: string | undefined
  /** Je Schlüssel die Ordner, die hier einmal herausgingen oder gesetzt wurden: Nur sie kann ein Leser entfernen. */
  const known = new Map<SettingKey, Set<string>>()

  function know(key: SettingKey, folders: Readonly<Record<string, unknown>>): void {
    const ids = known.get(key) ?? new Set<string>()
    for (const folder of Object.keys(folders)) ids.add(folderKey(folder, paths))
    known.set(key, ids)
  }

  /** Der Ordner in der Schreibweise, die er jetzt auf der Platte hat; nur Windows kennt mehrere. */
  function spelled(folder: string): string {
    if (paths !== 'win32') return folder
    const real = worktrees.realPath(folder)
    return folderKey(real, paths) === folderKey(folder, paths) ? real : folder
  }

  const spelledIn = ({ own, unreadable }: Folders): Folders => ({
    own: Object.fromEntries(Object.entries(own).map(([folder, value]) => [spelled(folder), value])),
    unreadable: unreadable === 'all' ? unreadable : unreadable.map(spelled)
  })

  const isRights = (key: SettingKey): boolean => {
    const name = appNames.get(key)
    return name ? 'rights' in coreSettings[name] : folderNames.has(key) || isServerKey(key)
  }

  const targetOf = (key: SettingKey) => (folderNames.has(key) || key === 'ollamaFolderMcpServers' ? 'folders' : 'app')

  function foldersAt(key: SettingKey): Folders {
    const name = folderNames.get(key)
    const found = spelledIn(name ? foldersIn(layer.ownReadings(name)) : serverFolders(servers.listsOf('folders')))
    const { own, unreadable } = found
    if (unreadable === 'all' || !(name ? layer.hasGaps(name) : servers.listsOf('folders').gaps)) return found
    return { own, unreadable: [...unreadable, ...mainsWithoutEntry(own, unreadable, worktrees, paths)] }
  }

  /** Der Wert, wie ihn die Schicht jetzt hat; `undefined` für einen Schlüssel, der noch in `settings.json` liegt. */
  function valueAt(key: SettingKey): { readonly value: unknown } | undefined {
    const name = appNames.get(key)
    // Die Definition nimmt an, was das Schema in `SETTINGS` annimmt; das prüft `core.test.ts` je Schlüssel.
    if (name) return { value: layer.current(name) }
    if (key === 'ollamaMcpServers') return { value: servers.listsOf('app').lists.get(null) ?? [] }
    if (!folderNames.has(key) && !isServerKey(key)) return undefined
    const { own } = foldersAt(key)
    know(key, own)
    return { value: own }
  }

  const movedKeys = [...appNames.keys(), ...folderNames.keys(), ...(Object.keys(SERVERS) as ServerKey[])]
  const moved = () => Object.fromEntries(movedKeys.map((key) => [key, valueAt(key)?.value])) as Partial<SettingValues>

  function unreadableOf(key: SettingKey): UnreadableSetting[] {
    const name = appNames.get(key)
    if (name) return layer.reading(name)?.source === 'strictest' ? [{ key }] : []
    if (key === 'ollamaMcpServers') return servers.listsOf('app').unreadable.length > 0 ? [{ key }] : []
    const { unreadable } = foldersAt(key)
    const isAll = unreadable === 'all' || layer.isWithheld(folderNames.get(key) ?? 'core.ollamaFolderMcpServers')
    return isAll ? [{ key }] : unreadable.map((folder) => ({ key, folder }))
  }

  /** Worktrees, in denen nichts gilt, obwohl ihr eigener Eintrag lesbar ist oder fehlt. */
  function ineffectiveOf(key: SettingKey): UnreadableSetting[] {
    if (targetOf(key) !== 'folders') return []
    const { own, unreadable } = foldersAt(key)
    if (unreadable === 'all') return []
    return withoutEffect(own, unreadable, worktrees, paths).map((folder) => ({ key, folder: spelled(folder) }))
  }

  const rightsKeys = movedKeys.filter(isRights)
  const standing = (): SettingsStanding => ({
    unreadable: rightsKeys.flatMap((key) => [...unreadableOf(key), ...ineffectiveOf(key)]),
    secrets: servers.standing()
  })

  /** Die Ordner, deren Wert sich von dem im Profil unterscheidet; ein bekannter, der verschwand, bekommt einen leeren Eintrag. */
  function changedFolders(key: SettingKey, next: Readonly<Record<string, unknown>>): [AbsolutePath, unknown][] {
    const before = foldersAt(key).own
    const kept = new Set(Object.keys(next).map((folder) => folderKey(folder, paths)))
    const isGone = (id: string) => !kept.has(id) && known.get(key)?.has(id) === true
    const gone = Object.keys(before).filter((folder) => isGone(folderKey(folder, paths)))
    const changed = Object.entries(next).filter(([folder, value]) => !same(before[folder], value))
    return [...changed, ...gone.filter((folder) => !same(before[folder], {})).map((folder) => [folder, {}] as const)] as [AbsolutePath, unknown][] // prettier-ignore
  }

  function assign(key: SettingKey, value: unknown, caller: SettingCaller) {
    const name = appNames.get(key)
    const folders = folderNames.get(key)
    if (name) return 'reason' in (isRights(key) ? layer.setNow(name, value, { caller }) : layer.assign(name, value))
    if (!folders) return true
    const next = value as Readonly<Record<string, unknown>>
    know(key, next)
    // Alle versuchen: Ein Ordner, der etwas entzieht, soll nicht an einem anderen scheitern.
    const changes = changedFolders(key, next)
    // Eine unlesbare Ablage sagt nicht, was darin steht: Ohne Schreiben ist nichts angekommen.
    if (changes.length === 0) return foldersAt(key).unreadable === 'all'
    return changes.filter(([folder, one]) => 'reason' in layer.setNow(folders, one, { caller, folder })).length > 0
  }

  /** Liegt der Wert noch in der gesperrten alten Datei? Dann kennt ihn niemand, und was hier steht, ist nur der Ersatz. */
  function isBehind(key: SettingKey): boolean {
    // Zuerst fragen: Das holt den Umzug nach, wenn die Sperre vorbei ist.
    if (!isWaiting()) return false
    const step = stepOf(key)
    return step !== undefined && !layer.hasMoved(step.version, step.target)
  }

  return {
    load() {
      const read = rest.load()
      if ('reason' in read) return { ...read, kept: moved() }
      // Was hier umgezogen ist, meldet die Schicht selbst als ungültig.
      const invalid = read.invalid.filter((key) => !movedKeys.includes(key))
      return { values: { ...read.values, ...moved() }, invalid }
    },
    refuses: (key, caller) => isRights(key) && (isServerKey(key) || !maySetRights(caller, key === 'agentApiAccess')),
    save(change, caller = { kind: 'core' }) {
      const { key, value } = change
      if (!movedKeys.includes(key)) return rest.save(change)
      // Eine Wahl ginge vor (E325), und was die gesperrte alte Datei zu diesem Ordner sagt, käme nie mehr herüber.
      if (isRights(key) && isBehind(key)) return { reason: 'io' }
      // Wer das Ereignis einer anderen hört, speichert vielleicht selbst etwas nach (`./choices.ts`).
      const outer = own
      own = appNames.get(key) ?? folderNames.get(key)
      try {
        return assign(key, value, caller) ? { reason: 'refused' } : undefined
      } finally {
        own = outer
      }
    },
    hasRights: isRights,
    folderId: (folder) => folderKey(folder, paths),
    fresh(key) {
      if (!isRights(key)) return undefined
      return isBehind(key) || layer.isBusy(targetOf(key)) ? undefined : valueAt(key)
    },
    applied(key, value) {
      const name =
        folderNames.get(key) ?? (key === 'ollamaFolderMcpServers' ? 'core.ollamaFolderMcpServers' : undefined)
      if (!name) return value
      const { unreadable } = foldersAt(key)
      const broken = unreadable === 'all' ? [] : unreadable
      return withWorktrees(name, value as Record<string, unknown>, broken, worktrees, paths) as typeof value
    },
    standing,
    unread: () => rightsKeys.filter((key) => unreadableOf(key).length > 0),
    follow(listener) {
      const tell = (key: SettingKey) => {
        const read = valueAt(key)
        if (read) listener({ key, value: read.value } as SettingChange)
      }
      layer.watch(({ key }) => {
        const old = oldNames.get(key)
        if (old && key !== own) tell(old)
      })
      servers.onChange(() => (Object.keys(SERVERS) as ServerKey[]).forEach(tell))
    }
  }
}
