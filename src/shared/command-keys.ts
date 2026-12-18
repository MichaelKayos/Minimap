/**
 * Tasten der Befehle (user-interface/05): die Schreibweise als Accelerator von
 * Electron, `Mod` ist Cmd unter macOS und Strg sonst, ihr Abgleich mit einem
 * Tastatur-Ereignis und ihre Schreibweise für Menü, Tooltip und
 * `aria-keyshortcuts`. Das Register selbst steht in `commands.ts`.
 */
import type { HostInfo } from './host'

type PlatformId = HostInfo['id']

/** Die Taste eines Befehls: `Mod+Shift+G`, oder je System. */
export type KeySpec = string | { readonly darwin: string; readonly other: string }

/** Accelerator von Electron für dieses System: `Mod` wird `Command` bzw. `Control`. */
export function acceleratorOf(keys: KeySpec, host: PlatformId): string {
  const spec = typeof keys === 'string' ? keys : host === 'darwin' ? keys.darwin : keys.other
  return spec.replace(/^Mod\+/, host === 'darwin' ? 'Command+' : 'Control+')
}

/** Was `matchesKeys` an einem Tastatur-Ereignis (`KeyboardEvent`) liest. */
export interface KeyPress {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  isComposing?: boolean
  getModifierState?: (key: string) => boolean
}

/** Namen im Accelerator, die `KeyboardEvent.key` anders schreibt. */
const EVENT_KEYS: Record<string, string> = {
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Plus: '+',
  Esc: 'Escape'
}

/**
 * AltGr ohne Alt (Linux). Unter Windows kommt AltGr als Strg+Alt und scheitert an
 * den Zusatztasten; happy-dom meldet AltGraph mit jedem Alt, darum zählt es nur ohne.
 */
const altGraph = (event: KeyPress): boolean => !!event.getModifierState?.('AltGraph') && !event.getModifierState('Alt')

/**
 * Trifft das Ereignis die Taste? Zusatztasten müssen genau stimmen. Ein Zeichen
 * ohne Zusatztaste (`/`, `N`) gilt mit und ohne Umschalt: Auf manchen
 * Tastaturen braucht es sie (`/` ist auf der deutschen Umschalt+7). AltGr und ein
 * Eingabe-Editor treffen nie.
 */
export function matchesKeys(event: KeyPress, keys: KeySpec, host: PlatformId): boolean {
  if (event.isComposing || altGraph(event)) return false
  const parts = acceleratorOf(keys, host).split('+')
  const key = parts.pop() ?? ''
  const has = (modifier: string): boolean => parts.includes(modifier)
  if (event.ctrlKey !== has('Control') || event.metaKey !== has('Command') || event.altKey !== has('Alt')) return false
  const character = key.length === 1
  if (!(character && parts.length === 0) && event.shiftKey !== has('Shift')) return false
  return character ? event.key.toLowerCase() === key.toLowerCase() : event.key === (EVENT_KEYS[key] ?? key)
}

const LABEL_WORDS: Record<string, string> = {
  Control: 'Ctrl',
  Command: 'Cmd',
  Left: '←',
  Right: '→',
  Up: '↑',
  Down: '↓'
}
const ARIA_WORDS: Record<string, string> = {
  Command: 'Meta',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown'
}
const translate = (keys: string, words: Record<string, string>): string =>
  keys
    .split('+')
    .map((part) => words[part] ?? part)
    .join('+')

/** Für Menü und Tooltip: `Ctrl+Shift+G`, `Alt+←`. */
export function keyLabel(keys: string): string {
  return translate(keys, LABEL_WORDS)
}

/** Für `aria-keyshortcuts`: `Meta+F`, `Alt+ArrowLeft`. */
export function ariaKeys(keys: string): string {
  return translate(keys, ARIA_WORDS)
}
