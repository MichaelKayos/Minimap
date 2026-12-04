import type { HostInfo } from '../../shared/host'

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
  return { type, key, code, ctrlKey, shiftKey, altKey, metaKey, isComposing, keyCode, altGraph: event.getModifierState('AltGraph') }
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

const PASS: TerminalAction = { kind: 'pass' }

/**
 * Umschalt+Enter: eine neue Zeile in der Eingabe, ohne abzuschicken. Mit
 * echtem `claude attach` geprüft (E-4): `\n` (wie Strg+J) tut genau das.
 */
const NEW_LINE = '\n'

/** Alt+V: So liest Claude Code unter Windows ein Bild aus der Zwischenablage selbst. */
export const PASTE_IMAGE = '\u001bv'

/**
 * Was eine Taste im Terminal unter Windows tut, wie in Windows Terminal und
 * VS Code. xterm.js macht aus Strg+V sonst das Steuerzeichen 0x16, und
 * Umschalt+Enter schickt die Eingabe ab.
 *
 * Nie angefasst: AltGr und Strg+Alt (auf deutscher Tastatur `@ { } [ ] \ | ~ €`),
 * Akzent-Tasten und Eingaben eines Eingabe-Editors. Jede Strg-Regel verlangt
 * darum `!altKey`.
 */
export function keyActionOf(event: KeyInput, hasSelection: boolean): TerminalAction {
  if (event.type !== 'keydown') return PASS
  if (event.isComposing || event.keyCode === 229 || event.key === 'Dead' || event.altGraph) return PASS
  if (event.metaKey) return PASS
  const letter = event.key.toLowerCase()
  if (event.ctrlKey && !event.altKey) {
    if (letter === 'v') return { kind: 'paste' }
    if (letter === 'c' && (event.shiftKey || hasSelection)) return { kind: 'copy' }
    return PASS
  }
  if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.altKey) {
    return { kind: 'send', data: NEW_LINE }
  }
  return PASS
}

/** Rechtsklick: Ist Text markiert, kopieren, sonst einfügen. */
export function mouseActionOf(hasSelection: boolean): TerminalAction {
  return hasSelection ? { kind: 'copy' } : { kind: 'paste' }
}

export interface TerminalKeys {
  keyActionOf: typeof keyActionOf
  mouseActionOf: typeof mouseActionOf
}

/**
 * Nur unter Windows. Unter macOS trägt Cmd+V `metaKey`, das xterm.js nicht
 * anfasst, und alles bleibt wie es ist.
 */
export function terminalKeysFor(host: Pick<HostInfo, 'id'>): TerminalKeys | undefined {
  return host.id === 'win32' ? { keyActionOf, mouseActionOf } : undefined
}
