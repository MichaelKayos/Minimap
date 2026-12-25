import type { HostInfo } from '../../../shared/host'
import { menuFunctionKeys, menuLettersWithCtrlShift, menuPunctuationWithCtrl } from '../../../shared/app-menu-commands'

/** Was der Handler von einem Tastendruck wissen muss. */
export interface KeyInput {
  type: string
  key: string
  code: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
  isComposing: boolean
  keyCode: number
  /** `getModifierState('AltGraph')`: AltGr auf deutscher Tastatur. */
  altGraph: boolean
}

export function keyInputOf(event: KeyboardEvent): KeyInput {
  const { type, key, code, ctrlKey, shiftKey, altKey, metaKey, isComposing, keyCode } = event
  return {
    type,
    key,
    code,
    ctrlKey,
    shiftKey,
    altKey,
    metaKey,
    isComposing,
    keyCode,
    altGraph: event.getModifierState('AltGraph')
  }
}

export type TerminalAction =
  /** xterm.js behandelt die Taste wie immer. */
  | { kind: 'pass' }
  /** Text der Zwischenablage einfügen; liegt dort nur ein Bild, Claude Code lesen lassen. */
  | { kind: 'paste' }
  /** Die Markierung kopieren und aufheben. */
  | { kind: 'copy' }
  /** Diese Zeichen statt der Taste an die Session schicken. */
  | { kind: 'send'; data: string }
  /** Nichts tun, auch nicht an die Session schicken. */
  | { kind: 'ignore' }
  /**
   * Ein Kürzel des Menüs: xterm.js lässt die Taste liegen, ohne sie abzufangen,
   * und das Menü bekommt sie.
   */
  | { kind: 'menu' }

const PASS: TerminalAction = { kind: 'pass' }

/** Strg+Umschalt+Buchstabe für das Menü. Strg+Buchstabe allein bleibt bei `claude`. */
const MENU_LETTERS = menuLettersWithCtrlShift('win32')
/** Strg+Satzzeichen für das Menü (Strg+, öffnet die Einstellungen); xterm.js behielte die Taste sonst. */
const MENU_PUNCTUATION = menuPunctuationWithCtrl('win32')
/** Funktionstasten des Menüs (F1: die Übersicht der Tastenkürzel); xterm.js schickte sonst eine Escape-Folge. */
const MENU_FUNCTION_KEYS = menuFunctionKeys('win32')

/**
 * Umschalt+Enter: eine neue Zeile in der Eingabe, ohne abzuschicken. Mit
 * echtem `claude attach` geprüft (E-4): `\n` (wie Strg+J) tut genau das.
 */
const NEW_LINE = '\n'

/**
 * So liest Claude Code ein Bild aus der Zwischenablage selbst: unter Windows
 * mit Alt+V, unter Linux mit Strg+V (das Steuerzeichen 0x16).
 */
const PASTE_IMAGE = { win32: '\u001bv', linux: '\u0016' } as const

/**
 * Was eine Taste im Terminal unter Windows und Linux tut, wie in Windows
 * Terminal und VS Code. xterm.js macht aus Strg+V sonst das Steuerzeichen 0x16, und
 * Umschalt+Enter schickt die Eingabe ab.
 *
 * Nie angefasst: AltGr und Strg+Alt (auf deutscher Tastatur `@ { } [ ] \ | ~ €`),
 * Akzent-Tasten und Eingaben eines Eingabe-Editors. Jede Strg-Regel verlangt
 * darum `!altKey`. Die einzige Ausnahme sind Strg+Alt+Pfeiltasten: Sie sind kein
 * Zeichen und wechseln das Feld (app-rahmen/41), also gehören sie dem Menü.
 */
export function keyActionOf(event: KeyInput, hasSelection: boolean): TerminalAction {
  if (event.type === 'keydown' && (switchesPane(event) || switchesTab(event))) return { kind: 'menu' }
  if (event.type !== 'keydown' || untouched(event)) return PASS
  if (isMenuFunctionKey(event)) return { kind: 'menu' }
  if (event.ctrlKey && !event.altKey) return ctrlActionOf(event, hasSelection)
  if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.altKey) {
    return { kind: 'send', data: NEW_LINE }
  }
  return PASS
}

/**
 * Strg+Alt+Pfeil wählt das Nachbarfeld. Vor `untouched` geprüft, denn unter
 * Windows meldet Chromium Strg+Alt auch als AltGr (`altGraph`); ein Pfeil ist
 * aber nie ein AltGr-Zeichen. Mit Umschalt oder Cmd ist es eine andere Taste.
 */
function switchesPane(event: KeyInput): boolean {
  return (
    event.ctrlKey &&
    event.altKey &&
    !event.shiftKey &&
    !event.metaKey &&
    !event.isComposing &&
    event.key.startsWith('Arrow')
  )
}

/** Die Tasten, mit denen Strg die Tabs wechselt oder verschiebt (app-rahmen/98, 99). */
const TAB_KEYS = new Set(['Tab', 'PageUp', 'PageDown'])

/**
 * Strg+Tab, Strg+Umschalt+Tab und Strg+Bild ab/auf (mit Umschalt: verschieben) gehören immer der App, auch im
 * Terminal (Plan `tabs.md`, Entscheidung 25): Keine der CLIs belegt sie. Das Fenster nimmt sie schon im Erfassen
 * (`frame/tab-keys.ts`); käme eine doch bis hier, ginge sie trotzdem nicht an die CLI.
 */
function switchesTab(event: KeyInput): boolean {
  return event.ctrlKey && !event.altKey && !event.metaKey && !event.isComposing && TAB_KEYS.has(event.key)
}

/** Eine Funktionstaste des Menüs ohne Zusatztaste; mit Zusatztaste bleibt sie bei `claude`. */
function isMenuFunctionKey(event: KeyInput): boolean {
  return MENU_FUNCTION_KEYS.has(event.key) && !event.ctrlKey && !event.altKey && !event.shiftKey
}

/** Eingabe-Editor, Akzent-Taste, AltGr und Cmd bleiben bei xterm.js. */
function untouched(event: KeyInput): boolean {
  return event.isComposing || event.keyCode === 229 || event.key === 'Dead' || event.altGraph || event.metaKey
}

/** Strg ohne Alt, mit oder ohne Umschalt. */
function ctrlActionOf(event: KeyInput, hasSelection: boolean): TerminalAction {
  const letter = letterOf(event)
  if (letter === 'v') return { kind: 'paste' }
  if (letter === 'c' && hasSelection) return { kind: 'copy' }
  // Strg+Umschalt+C schickt nie ^C; ohne Markierung bleibt die Zwischenablage, wie sie ist (T14).
  if (letter === 'c' && event.shiftKey) return { kind: 'ignore' }
  if (isMenuKey(event, letter)) return { kind: 'menu' }
  return PASS
}

/** Ein Kürzel des Menüs: Strg+Umschalt+Buchstabe oder Strg+Satzzeichen (Strg+, öffnet die Einstellungen, app-rahmen/84). */
function isMenuKey(event: KeyInput, letter: string): boolean {
  return event.shiftKey ? MENU_LETTERS.has(letter) : MENU_PUNCTUATION.has(event.key)
}

/**
 * Der Buchstabe der Taste. Gibt das Layout keinen lateinischen her (etwa
 * Kyrillisch), zählt die Taste selbst (`KeyV`), wie bei Windows Terminal (T14).
 */
function letterOf(event: KeyInput): string {
  const letter = event.key.toLowerCase()
  if (/^[a-z]$/.test(letter)) return letter
  const code = /^Key([A-Z])$/.exec(event.code)
  return code ? code[1]!.toLowerCase() : letter
}

/** Rechtsklick: Ist Text markiert, kopieren, sonst einfügen. */
export function mouseActionOf(hasSelection: boolean): TerminalAction {
  return hasSelection ? { kind: 'copy' } : { kind: 'paste' }
}

/**
 * Dateien und Ordner aus dem Windows-Explorer, losgelassen über dem Terminal:
 * ihre Pfade für die Eingabe, wie in Windows Terminal. Mit Leerzeichen in
 * Anführungszeichen, dahinter ein Leerzeichen, das trennt, was folgt (U21).
 */
export function droppedPathsText(paths: readonly string[]): string {
  const quoted = paths.filter(Boolean).map((path) => (/\s/.test(path) ? `"${path}"` : path))
  return quoted.length ? `${quoted.join(' ')} ` : ''
}

export interface TerminalKeys {
  /** Was Claude Code bekommt, wenn in der Zwischenablage nur ein Bild liegt. */
  pasteImage: string
  keyActionOf: typeof keyActionOf
  mouseActionOf: typeof mouseActionOf
  droppedPathsText: typeof droppedPathsText
}

/**
 * In der reinen Shell bleiben die Funktionstasten des Menüs bei der Shell: F1 ist
 * dort ihre Hilfe (PowerShell). Die Übersicht öffnen dort Menü und `?` außerhalb.
 */
function shellKeyActionOf(event: KeyInput, hasSelection: boolean): TerminalAction {
  return isMenuFunctionKey(event) ? PASS : keyActionOf(event, hasSelection)
}

/**
 * Unter Windows und Linux, wo die Kürzel der App Strg tragen. Unter macOS trägt
 * Cmd+V `metaKey`, das xterm.js nicht anfasst, und alles bleibt wie es ist,
 * auch das Ziehen aus dem Finder. `shell`: das Terminal einer reinen Shell
 * (`ShellTerminal.vue`), sonst das einer Claude-Session.
 */
export function terminalKeysFor(
  host: Pick<HostInfo, 'id'>,
  terminal: 'session' | 'shell' = 'session'
): TerminalKeys | undefined {
  if (host.id === 'darwin') return undefined
  return {
    pasteImage: PASTE_IMAGE[host.id],
    keyActionOf: terminal === 'shell' ? shellKeyActionOf : keyActionOf,
    mouseActionOf,
    droppedPathsText
  }
}

/** Das Terminal ist bedienbar: im Vollbild und mit laufendem attach. */
export function terminalIsOperable(terminal: { fullscreen: boolean; attachState: string }): boolean {
  return terminal.fullscreen && terminal.attachState === 'running'
}

/**
 * Die rechte Taste gehört dem Rechtsklick oben. Im Mausmodus meldete xterm.js
 * sie sonst auch an claude, und claude fügte selbst noch einmal ein (T14).
 * `true`: xterm.js bekommt das Ereignis nicht.
 */
export function keepsRightButton(
  event: { button: number },
  terminal: { fullscreen: boolean; attachState: string; hasKeys: boolean }
): boolean {
  return event.button === 2 && terminal.hasKeys && terminalIsOperable(terminal)
}

/**
 * Claude meldet sich jede Mausbewegung (Mausmodus 1003, SGR-Meldungen). xterm.js zählt die
 * Meldung als Eingabe und hebt die Markierung auf, bevor Strg+C oder der
 * Rechtsklick sie kopieren. Darum gehen Bewegungen ohne Taste nicht an claude,
 * solange etwas markiert ist (T14). `true`: xterm.js bekommt das Ereignis nicht.
 */
export function keepsSelection(
  event: { buttons: number },
  terminal: { hasKeys: boolean; hasSelection: boolean }
): boolean {
  return event.buttons === 0 && terminal.hasKeys && terminal.hasSelection
}
