import { describe, expect, it } from 'vitest'
import { commandForKey, uiCommands } from '@src/shared/commands'
import { type KeyPress } from '@src/shared/command-keys'
import { directionOfButton, historyShortcut, keyBelongsToTerminal } from '@src/renderer/src/frame/history-keys'

const key = (init: Partial<KeyPress>): KeyPress => ({
  key: '',
  altKey: false,
  ctrlKey: false,
  shiftKey: false,
  metaKey: false,
  isComposing: false,
  ...init
})
const win = { id: 'win32' } as const
const mac = { id: 'darwin' } as const
/** Welchen der beiden Befehle die Taste trifft; die Taste steht im Register (app-rahmen/49). */
const directionOfKey = (event: KeyPress, host: { id: 'win32' | 'linux' | 'darwin' }) =>
  commandForKey(event, uiCommands, ['history-back', 'history-forward'], host.id)?.replace('history-', '')

describe('Kürzel für Zurück und Vor (app-rahmen/30)', () => {
  it('Alt+← und Alt+→ unter Windows und Linux', () => {
    expect(directionOfKey(key({ key: 'ArrowLeft', altKey: true }), win)).toBe('back')
    expect(directionOfKey(key({ key: 'ArrowRight', altKey: true }), { id: 'linux' })).toBe('forward')
  })

  it('Cmd+[ und Cmd+] unter macOS', () => {
    expect(directionOfKey(key({ key: '[', metaKey: true }), mac)).toBe('back')
    expect(directionOfKey(key({ key: ']', metaKey: true }), mac)).toBe('forward')
    expect(directionOfKey(key({ key: 'ArrowLeft', altKey: true }), mac)).toBeUndefined()
  })

  it('die Pfeile allein, mit Strg, Umschalt, AltGr oder im Eingabe-Editor bleiben unberührt', () => {
    expect(directionOfKey(key({ key: 'ArrowLeft' }), win)).toBeUndefined()
    expect(directionOfKey(key({ key: 'ArrowLeft', altKey: true, ctrlKey: true }), win)).toBeUndefined()
    expect(directionOfKey(key({ key: 'ArrowLeft', altKey: true, shiftKey: true }), win)).toBeUndefined()
    expect(directionOfKey(key({ key: 'ArrowLeft', altKey: true, isComposing: true }), win)).toBeUndefined()
    expect(
      directionOfKey(
        { ...key({ key: 'ArrowLeft', altKey: true }), getModifierState: (name) => name === 'AltGraph' },
        win
      )
    ).toBeUndefined()
  })

  it('Maustasten 3 und 4', () => {
    expect(directionOfButton(3)).toBe('back')
    expect(directionOfButton(4)).toBe('forward')
    expect(directionOfButton(0)).toBeUndefined()
    expect(directionOfButton(1)).toBeUndefined()
  })

  it('der Tooltip nennt das Kürzel des Systems', () => {
    expect(historyShortcut(win, 'back')).toBe('Alt+←')
    expect(historyShortcut(win, 'forward')).toBe('Alt+→')
    expect(historyShortcut(mac, 'back')).toBe('Cmd+[')
  })

  it('im Terminal gehört Alt+← der Eingabezeile, unter macOS gibt es keinen Streit', () => {
    const terminal = document.createElement('div')
    terminal.className = 'xterm'
    const field = document.createElement('textarea')
    terminal.append(field)
    expect(keyBelongsToTerminal(field, win)).toBe(true)
    expect(keyBelongsToTerminal(field, mac)).toBe(false)
    expect(keyBelongsToTerminal(document.createElement('div'), win)).toBe(false)
    expect(keyBelongsToTerminal(null, win)).toBe(false)
  })
})
