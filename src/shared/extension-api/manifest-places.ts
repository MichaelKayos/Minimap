/**
 * Die Plätze der Befehle einer Nutzer-Erweiterung im Manifest (erweiterungen/28, Entscheidung 4): im App-Menü
 * (`menu`, `section`, `before`), ihr Kürzel (`keys`) und ihr Platz in der Übersicht der Kürzel (`overview`). Was das
 * Schema allein nicht prüft, meldet `placeIssues` als Pfade (`contributes.commands.<befehl>.<feld>`), damit ein
 * unbekannter Platz nie den Menübau erreicht (`inMenuOrder` wirft dort).
 *
 * Ohne Node und Vue.
 */
import { appMenuCommands, type AppMenuCommand, type AppSubmenu } from '../app-menu-commands'
import type { KeySpec } from '../command-keys'
import { commandPlaces } from '../key-overview'

/** Die Untermenüs, in denen Nutzer-Befehle stehen dürfen. */
export const USER_SUBMENUS = ['file', 'view', 'go', 'diagnostics', 'help'] as const satisfies readonly AppSubmenu[]

/** Eine Taste nach Electron: Buchstabe, Ziffer, Funktionstaste, Pfeil oder Satzzeichen. */
const KEY = /^(?:[A-Za-z0-9]|F(?:[1-9]|1\d|2[0-4])|Up|Down|Left|Right|[,./;'[\]\\=`-])$/
const MODIFIER = new Set(['Mod', 'Control', 'Command', 'Alt', 'Shift'])
/** Eine dieser Zusatztasten ist Pflicht (Offen 2): Sonst feuerte das Kürzel beim Tippen in Feldern und im Terminal. */
const STRONG = new Set(['Mod', 'Control', 'Command', 'Alt'])

/** Ein Kürzel einer Nutzer-Erweiterung: bis 40 Zeichen, Zusatztasten ohne Doppel, dann eine Taste. */
function validAccelerator(keys: string): boolean {
  if (keys.length > 40) return false
  const parts = keys.split('+')
  const key = parts.pop() ?? ''
  if (!KEY.test(key) || new Set(parts).size !== parts.length || !parts.every((part) => MODIFIER.has(part))) return false
  if (parts.some((part) => STRONG.has(part))) return true
  // Nur eine Funktionstaste darf allein oder mit Umschalt stehen.
  return /^F\d{1,2}$/.test(key)
}

/** `keys` als Text oder je System (`{ darwin, other }`), jedes ein gültiges Kürzel. */
export function validUserKeys(keys: KeySpec): boolean {
  return typeof keys === 'string'
    ? validAccelerator(keys)
    : validAccelerator(keys.darwin) && validAccelerator(keys.other)
}

/** Was `placeIssues` von einem Befehl liest. */
interface CommandPlace {
  readonly keys?: KeySpec | undefined
  readonly menu?: AppSubmenu | undefined
  readonly section?: string | undefined
  readonly before?: string | undefined
  readonly overview?: { readonly area: string; readonly before?: string | undefined } | undefined
}

const menuOf = (id: string): AppSubmenu | undefined =>
  Object.hasOwn(appMenuCommands, id)
    ? (appMenuCommands as Readonly<Record<string, AppMenuCommand>>)[id]?.menu
    : undefined

/** Ein nicht ausgelassener Platz der Übersicht in diesem Bereich. */
function overviewPlace(area: string, id: string): boolean {
  const place = Object.hasOwn(commandPlaces, id) ? (commandPlaces as Readonly<Record<string, object>>)[id] : undefined
  return place !== undefined && 'area' in place && place.area === area
}

/** Die Befunde zum Platz im Menü: `before` und `section` nur mit `menu`, `before` im selben Untermenü. */
function menuIssues({ menu, before, section }: CommandPlace): string[] {
  if (menu !== undefined) return before !== undefined && menuOf(before) !== menu ? ['before'] : []
  return [...(before === undefined ? [] : ['before']), ...(section === undefined ? [] : ['section'])]
}

/** Die Befunde zur Übersicht: Pflicht mit `keys`, `overview.before` eine Zeile im selben Bereich. */
function overviewIssues({ keys, overview }: CommandPlace): string[] {
  if (overview === undefined) return keys === undefined ? [] : ['overview']
  return overview.before !== undefined && !overviewPlace(overview.area, overview.before) ? ['overview.before'] : []
}

/** Die Befunde eines Befehls, als Felder unter seinem Pfad. */
const commandIssues = (command: CommandPlace): string[] => [...menuIssues(command), ...overviewIssues(command)]

/** Die Plätze aller Befehle des Manifests, als Pfade. */
export function placeIssues(commands: Readonly<Record<string, CommandPlace>>): string[] {
  return Object.entries(commands).flatMap(([name, command]) =>
    commandIssues(command).map((field) => `contributes.commands.${name}.${field}`)
  )
}
