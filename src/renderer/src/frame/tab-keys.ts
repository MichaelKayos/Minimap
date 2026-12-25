/**
 * Die Kürzel der Tabs (app-rahmen/98, Plan `tabs.md`, Entscheidungen 10, 24 und 25) als reine Entscheidung ohne Vue:
 * `tabKeyOf` sagt, was eine Taste an den Tabs tut, `planTab` den Schritt in der Leiste.
 *
 * - Strg+Tab und Strg+Umschalt+Tab, auch Strg+Bild ab und Strg+Bild auf: nächster und voriger Tab in der Folge der
 *   Leiste (nicht nach letzter Benutzung), im Kreis; überall im Fenster, auch im Terminal.
 * - Mod+1 bis 8 zeigen Tab 1 bis 8, Mod+9 den letzten; Mod+T öffnet einen Workspace-Tab. Unter Windows und Linux gehen
 *   Strg+1 bis 9 und Strg+T im Terminal an die CLI (Claude Code, Codex und Gemini belegen Strg+T).
 * - Mod+Umschalt+Bild auf und ab verschieben den Tab (app-rahmen/99).
 *
 * Mod+W nimmt das Menü (`go-closeTab`), nicht das Fenster: Im Terminal unter Windows und Linux behält xterm.js Strg+W.
 */
import { appMenuCommands } from '../../../shared/app-menu-commands'
import { matchesKeys, type KeyPress } from '../../../shared/command-keys'
import type { HostInfo } from '../../../shared/host'

type PlatformId = HostInfo['id']

/** Die Befehle unter „Gehe zu“, deren Taste das Fenster vor dem Terminal abfängt. */
const tabKeyCommands = ['nextTab', 'previousTab', 'lastTab', 'newTab', 'moveTabLeft', 'moveTabRight'] as const

type TabKeyCommand = (typeof tabKeyCommands)[number]

/** Die Befehle der Tabs unter „Gehe zu“. */
type TabCommand = TabKeyCommand | 'closeTab'

/** Was eine Taste an den Tabs tut: ein Befehl unter „Gehe zu“ oder Tab `index` (0-basiert) zeigen. */
export type TabKey = { command: TabKeyCommand } | { index: number }

/** Was die Leiste tun soll. */
export type TabAction = 'next' | 'previous' | 'last' | 'new' | 'close' | { index: number } | { move: -1 | 1 }

const TAB_ACTIONS: Record<TabCommand, TabAction> = {
  nextTab: 'next',
  previousTab: 'previous',
  lastTab: 'last',
  newTab: 'new',
  closeTab: 'close',
  moveTabLeft: { move: -1 },
  moveTabRight: { move: 1 }
}

export const tabActionOf = (command: TabCommand): TabAction => TAB_ACTIONS[command]

/** Ein Befehl der Tabs unter „Gehe zu“? */
export const isTabCommand = (command: string): command is TabCommand => Object.hasOwn(TAB_ACTIONS, command)

/** Zweite Tasten neben denen im Register; sie stehen nur in der Übersicht, nicht im Menü. */
const ALIASES: Partial<Record<TabKeyCommand, string>> = {
  nextTab: 'Control+PageDown',
  previousTab: 'Control+PageUp'
}

/** Im Terminal unter Windows und Linux gehören diese Tasten der CLI. */
const CLI_KEEPS: ReadonlySet<TabKeyCommand> = new Set(['lastTab', 'newTab'])

type Press = KeyPress & { code?: string }

/** Nur Mod gedrückt: Cmd unter macOS, sonst Strg; kein Eingabe-Editor. */
function onlyMod(press: Press, host: PlatformId): boolean {
  const [mod, other] = host === 'darwin' ? [press.metaKey, press.ctrlKey] : [press.ctrlKey, press.metaKey]
  return mod && !other && !press.altKey && !press.shiftKey && !press.isComposing
}

/** Mod+1 bis Mod+9: die Ziffer, am Zeichen oder an der Taste (`Digit1`, etwa unter AZERTY). */
function digitOf(press: Press, host: PlatformId): number | undefined {
  if (!onlyMod(press, host)) return undefined
  const digit = /^[1-9]$/.exec(press.key)?.[0] ?? /^Digit([1-9])$/.exec(press.code ?? '')?.[1]
  return digit === undefined ? undefined : Number(digit)
}

const matches = (press: Press, command: TabKeyCommand, host: PlatformId): boolean => {
  const alias = ALIASES[command]
  return (
    matchesKeys(press, appMenuCommands[`go-${command}`].keys, host) ||
    (alias !== undefined && matchesKeys(press, alias, host))
  )
}

/**
 * Was die Taste an den Tabs tut. `terminalKeeps`: Der Fokus steht im Terminal unter Windows oder Linux
 * (`keyBelongsToTerminal`); dann gehen Strg+1 bis 9 und Strg+T an die CLI.
 */
export function tabKeyOf(press: Press, host: PlatformId, terminalKeeps: boolean): TabKey | undefined {
  const digit = digitOf(press, host)
  if (digit !== undefined && digit < 9) return terminalKeeps ? undefined : { index: digit - 1 }
  const command = digit === 9 ? 'lastTab' : tabKeyCommands.find((one) => matches(press, one, host))
  if (!command || (terminalKeeps && CLI_KEEPS.has(command))) return undefined
  return { command }
}

/** Der Schritt in der Leiste. */
export type TabStep =
  | { do: 'nothing' }
  | { do: 'show'; tab: number }
  | { do: 'new' }
  | { do: 'close'; tab: number }
  /** Mod+W am letzten Tab: das Fenster schließen wie sein ✕ (ADR 0025, ADR 0049). */
  | { do: 'closeWindow' }
  | { do: 'move'; tab: number; to: number }

const NOTHING: TabStep = { do: 'nothing' }

/** Der Tab an der Stelle, die `action` nennt; im Kreis für nächsten und vorigen. */
function targetOf(action: 'next' | 'previous' | 'last' | { index: number }, ids: readonly number[], at: number) {
  if (action === 'last') return ids.at(-1)
  if (typeof action === 'object') return ids[action.index]
  const step = action === 'next' ? 1 : -1
  return ids[(at + step + ids.length) % ids.length]
}

/** Was `action` mit den Tabs `ids` (Folge der Leiste) und dem vorderen `front` tut. */
export function planTab(action: TabAction, ids: readonly number[], front: number | undefined): TabStep {
  if (action === 'new') return { do: 'new' }
  const at = Math.max(0, ids.indexOf(front ?? -1))
  const current = ids[at]
  if (action === 'close')
    return ids.length > 1 && current !== undefined ? { do: 'close', tab: current } : { do: 'closeWindow' }
  if (current === undefined) return NOTHING
  if (typeof action === 'object' && 'move' in action) {
    const to = at + action.move
    return to < 0 || to >= ids.length ? NOTHING : { do: 'move', tab: current, to }
  }
  const target = targetOf(action, ids, at)
  return target === undefined || target === current ? NOTHING : { do: 'show', tab: target }
}
