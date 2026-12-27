/**
 * Kürzel der Nutzer-Erweiterungen (erweiterungen/28, Entscheidung 5): Der Kern gewinnt, dann die frühere Erweiterung
 * in der Folge des Registers (Nutzerdaten → Ordner, Q16). Das Kürzel der späteren gilt nicht; die Liste der
 * Erweiterungen nennt es als Wort. Hauptprozess (Menü), Fenster (Auslösen, Übersicht) und Liste rufen dieselbe
 * Funktion und entscheiden darum gleich.
 *
 * Verglichen wird je System in einer Normalform: `Mod` aufgelöst, Zusatztasten in fester Folge, ein Buchstabe groß.
 * Ohne Node und Vue; wirft nie.
 */
import { appMenuCommands } from '../app-menu-commands'
import { acceleratorOf, type KeySpec } from '../command-keys'
import type { Command } from '../command-types'
import { sessionMenuCommands, uiCommands } from '../commands'
import { gitCommitMenuCommands } from '../git-commit-commands'
import type { HostInfo } from '../host'
import { keyCatalog, type KeyCatalogEntry } from '../key-catalog'
import { paneMenuCommands } from '../pane-menu-commands'
import { nameIn, type Plugin } from './define'

type PlatformId = HostInfo['id']

/** Die Folge der Zusatztasten in der Normalform. */
const MODIFIERS = ['Control', 'Command', 'Alt', 'Shift'] as const

/**
 * Kürzel der Rollen von Electron ohne Eintrag im Register (Bearbeiten, Fenster, Ansicht): Sie gehören dem Kern,
 * auch wenn kein Befehl sie nennt.
 */
const RESERVED_KEYS: readonly KeySpec[] = [
  'Mod+C',
  'Mod+X',
  'Mod+V',
  'Mod+A',
  'Mod+Z',
  'Mod+Shift+Z',
  'Mod+Y',
  'Mod+M',
  'Command+H',
  'Command+Alt+H',
  'F11',
  'Control+Command+F',
  'Mod+R',
  'Mod+Alt+Shift+R',
  'Mod+Alt+I',
  'F12',
  'Alt+F4'
]

/** Die Normalform eines Accelerators dieses Systems: `Control+Shift+K` für `Mod+shift+k` unter Linux. */
export function normalAccelerator(keys: KeySpec, host: PlatformId): string {
  const parts = acceleratorOf(keys, host).split('+')
  const key = parts.pop() ?? ''
  const modifiers = MODIFIERS.filter((modifier) => parts.includes(modifier))
  return [...modifiers, key.length === 1 ? key.toUpperCase() : key].join('+')
}

/** Die Tasten außerhalb des Registers, die auf diesem System gelten (`hosts`). */
const catalogKeys = (host: PlatformId): KeySpec[] =>
  Object.values(keyCatalog as Readonly<Record<string, KeyCatalogEntry>>).flatMap((entry) =>
    entry.hosts && !entry.hosts.includes(host) ? [] : [...entry.keys]
  )

/** Jede Taste des Kerns auf diesem System, in Normalform. */
export function coreAccelerators(host: PlatformId): ReadonlySet<string> {
  const groups = [appMenuCommands, uiCommands, paneMenuCommands, sessionMenuCommands, gitCommitMenuCommands]
  const keys = groups.flatMap((group) =>
    Object.values(group as Readonly<Record<string, Pick<Command<never>, 'keys'>>>).flatMap(({ keys }) =>
      keys === undefined ? [] : [keys]
    )
  )
  return new Set([...keys, ...catalogKeys(host), ...RESERVED_KEYS].map((keys) => normalAccelerator(keys, host)))
}

/**
 * Außer unter macOS gehört jedes Strg+Buchstabe ohne Umschalt und Alt dem Terminal (Kopf von
 * `app-menu-commands.ts`): Claude Code bekommt dafür ein Steuerzeichen.
 */
const terminalKey = (normal: string, host: PlatformId): boolean => host !== 'darwin' && /^Control\+[A-Z]$/.test(normal)

/** Ein Kürzel einer Erweiterung, das nicht gilt, und wer es hat: der Kern oder eine frühere Erweiterung. */
export interface TakenKey {
  /** `<id>.<befehl>` (`nameIn`). */
  readonly command: string
  readonly keys: KeySpec
  readonly by: 'core' | string
}

interface UserKeys {
  /** Je `<id>.<befehl>` die geltende Taste. */
  readonly applied: ReadonlyMap<string, KeySpec>
  /** Je Erweiterung die Kürzel, die nicht gelten. */
  readonly taken: ReadonlyMap<string, readonly TakenKey[]>
}

/** Die Befehle einer Erweiterung mit Taste: aus dem App-Menü und der Oberfläche, in ihrer Folge. */
const keyedCommands = (plugin: Plugin): [string, KeySpec][] =>
  [...Object.entries(plugin.menuCommands), ...Object.entries(plugin.uiCommands ?? {})].flatMap(([name, command]) =>
    command.keys === undefined ? [] : [[nameIn(plugin, name), command.keys] as [string, KeySpec]]
  )

/**
 * Welche Kürzel der laufenden Nutzer-Erweiterungen gelten (`running` in der Folge des Registers, Q16). Eine
 * abgeschaltete steht nicht in `running` und sperrt darum keine Taste.
 */
export function userKeys(host: PlatformId, running: readonly Plugin[], core = coreAccelerators(host)): UserKeys {
  const applied = new Map<string, KeySpec>()
  const taken = new Map<string, TakenKey[]>()
  const owners = new Map<string, string>()
  for (const plugin of running)
    for (const [command, keys] of keyedCommands(plugin)) {
      const normal = normalAccelerator(keys, host)
      const by = core.has(normal) || terminalKey(normal, host) ? 'core' : owners.get(normal)
      if (by === undefined) {
        owners.set(normal, plugin.id)
        applied.set(command, keys)
      } else taken.set(plugin.id, [...(taken.get(plugin.id) ?? []), { command, keys, by }])
    }
  return { applied, taken }
}
