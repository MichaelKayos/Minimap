import { describe, expect, it } from 'vitest'
import { menuFunctionKeys, menuPunctuationWithCtrl } from '@src/shared/app-menu-commands'
import {
  droppedPathsText,
  keepsRightButton,
  keepsSelection,
  keyActionOf,
  mouseActionOf,
  terminalIsOperable,
  terminalKeysFor,
  type KeyInput
} from '@src/renderer/src/terminal/terminal-keys'

const key = (input: Partial<KeyInput> & Pick<KeyInput, 'key'>): KeyInput => ({
  type: 'keydown',
  code: '',
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  isComposing: false,
  keyCode: 0,
  altGraph: false,
  ...input
})

describe('Tasten im Terminal unter Windows', () => {
  it('Strg+V und Strg+Umschalt+V fügen ein', () => {
    expect(keyActionOf(key({ key: 'v', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
    expect(keyActionOf(key({ key: 'V', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'paste' })
  })

  it('Strg+C kopiert nur bei Markierung, sonst geht ^C durch', () => {
    expect(keyActionOf(key({ key: 'c', ctrlKey: true }), true)).toEqual({ kind: 'copy' })
    expect(keyActionOf(key({ key: 'c', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Strg+Umschalt+C kopiert die Markierung und schickt nie ^C; ohne Markierung tut es nichts (T14)', () => {
    expect(keyActionOf(key({ key: 'C', ctrlKey: true, shiftKey: true }), true)).toEqual({ kind: 'copy' })
    // Sonst stünde danach eine leere Zwischenablage da.
    expect(keyActionOf(key({ key: 'C', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'ignore' })
  })

  it('erkennt Strg+V und Strg+C auf Tastaturen ohne lateinische Buchstaben an der Taste (T14)', () => {
    // Russisches Layout: Die Taste V schreibt „м“, die Taste C „с“.
    expect(keyActionOf(key({ key: 'м', code: 'KeyV', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
    expect(keyActionOf(key({ key: 'с', code: 'KeyC', ctrlKey: true }), true)).toEqual({ kind: 'copy' })
    // Gibt die Taste einen lateinischen Buchstaben, gilt der: Dvorak schreibt auf KeyV ein „k“.
    expect(keyActionOf(key({ key: 'k', code: 'KeyV', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', code: 'Period', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
  })

  it('lässt die Menü-Kürzel mit Strg+Umschalt zum Menü durch, ohne sie an claude zu schicken', () => {
    for (const letter of ['G', 'S', 'A', 'D', 'O', 'N', 'T']) {
      expect(keyActionOf(key({ key: letter, ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'menu' })
    }
    // Ohne Umschalt bleiben sie bei claude, etwa Strg+O für das Transcript.
    expect(keyActionOf(key({ key: 'o', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'g', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 't', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    // Strg+Umschalt+P ist kein Menü-Kürzel; Strg+Alt+Umschalt+G auch nicht.
    expect(keyActionOf(key({ key: 'P', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'G', ctrlKey: true, shiftKey: true, altKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Strg+Umschalt+K („Nächste Entscheidung“) bleibt bei claude: Im Terminal täte der Befehl nichts (R2)', () => {
    expect(keyActionOf(key({ key: 'K', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Umschalt+Enter schickt eine neue Zeile statt abzuschicken', () => {
    expect(keyActionOf(key({ key: 'Enter', shiftKey: true }), false)).toEqual({ kind: 'send', data: '\n' })
    expect(keyActionOf(key({ key: 'Enter' }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt AltGr, Strg+Alt und Akzent-Tasten unangetastet', () => {
    // AltGr+Q ergibt auf deutscher Tastatur @ und meldet Strg und Alt zugleich.
    expect(keyActionOf(key({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true }), false)).toEqual({
      kind: 'pass'
    })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, altKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'Dead', code: 'Equal' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, isComposing: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, keyCode: 229 }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt die AltGr-Zeichen der deutschen Tastatur beim Terminal (app-rahmen/41)', () => {
    // Unter Windows melden `\ [ ] { } @ | ~` Strg und Alt zugleich, dazu AltGr.
    const altGr = [
      ['\\', 'Minus'],
      ['[', 'Digit8'],
      [']', 'Digit9'],
      ['{', 'Digit7'],
      ['}', 'Digit0'],
      ['@', 'KeyQ'],
      ['|', 'IntlBackslash'],
      ['~', 'BracketRight']
    ] as const
    for (const [character, code] of altGr) {
      expect(keyActionOf(key({ key: character, code, ctrlKey: true, altKey: true, altGraph: true }), false)).toEqual({
        kind: 'pass'
      })
    }
  })

  it('gibt Strg+Alt+Pfeil an das Menü, auch wenn Chromium es als AltGr meldet (app-rahmen/41)', () => {
    for (const arrow of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      expect(keyActionOf(key({ key: arrow, ctrlKey: true, altKey: true }), false)).toEqual({ kind: 'menu' })
      expect(keyActionOf(key({ key: arrow, ctrlKey: true, altKey: true, altGraph: true }), false)).toEqual({
        kind: 'menu'
      })
    }
    // Pfeile mit nur einer der beiden Tasten, mit Umschalt oder als keyup bleiben bei claude.
    expect(keyActionOf(key({ key: 'ArrowLeft', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'ArrowLeft', altKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'ArrowLeft', ctrlKey: true, altKey: true, shiftKey: true }), false)).toEqual({
      kind: 'pass'
    })
    expect(keyActionOf(key({ type: 'keyup', key: 'ArrowLeft', ctrlKey: true, altKey: true }), false)).toEqual({
      kind: 'pass'
    })
  })

  it('lässt F1 für die Übersicht der Tastenkürzel zum Menü durch, ohne Escape-Folge an claude (hotkeys-anzeigen/04)', () => {
    // Aus dem Register: F1 ist die einzige Funktionstaste des Menüs; unter macOS gilt Cmd+/.
    expect([...menuFunctionKeys('win32')]).toEqual(['F1'])
    expect([...menuFunctionKeys('linux')]).toEqual(['F1'])
    expect([...menuFunctionKeys('darwin')]).toEqual([])
    expect(keyActionOf(key({ key: 'F1' }), false)).toEqual({ kind: 'menu' })
    // Mit Zusatztaste und andere Funktionstasten bleiben bei claude; das Loslassen geht an xterm.js.
    for (const modifier of ['ctrlKey', 'altKey', 'shiftKey'] as const) {
      expect(keyActionOf(key({ key: 'F1', [modifier]: true }), false)).toEqual({ kind: 'pass' })
    }
    expect(keyActionOf(key({ key: 'F2' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ type: 'keyup', key: 'F1' }), false)).toEqual({ kind: 'pass' })
    // `?` ist ein Zeichen für claude.
    expect(keyActionOf(key({ key: '?', shiftKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt Strg+, für die Einstellungen zum Menü durch; Strg+- und Strg+0 bleiben beim Terminal (app-rahmen/84)', () => {
    expect([...menuPunctuationWithCtrl('win32')]).toEqual([','])
    expect([...menuPunctuationWithCtrl('darwin')]).toEqual([])
    expect(keyActionOf(key({ key: ',', ctrlKey: true }), false)).toEqual({ kind: 'menu' })
    expect(keyActionOf(key({ key: ',', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: ',' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: '-', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt Strg+Umschalt+W und +M für das Menü durch, Strg+W bleibt bei claude', () => {
    expect(keyActionOf(key({ key: 'W', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'menu' })
    expect(keyActionOf(key({ key: 'w', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt Alt+V durch: so liest Claude Code ein Bild selbst', () => {
    expect(keyActionOf(key({ key: 'v', altKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('fasst nur keydown an: keyup und keypress gehen durch', () => {
    expect(keyActionOf(key({ type: 'keyup', key: 'v', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Rechtsklick kopiert bei Markierung, sonst fügt er ein', () => {
    expect(mouseActionOf(true)).toEqual({ kind: 'copy' })
    expect(mouseActionOf(false)).toEqual({ kind: 'paste' })
  })
})

describe('Tasten je System', () => {
  it('hängt unter macOS keinen Handler ein', () => {
    expect(terminalKeysFor({ id: 'darwin' })).toBeUndefined()
  })

  it('hängt unter Windows den Handler ein; ein Bild holt Claude Code mit Alt+V', () => {
    expect(terminalKeysFor({ id: 'win32' })).toEqual({
      pasteImage: '\u001bv',
      keyActionOf,
      mouseActionOf,
      droppedPathsText
    })
  })

  it('hängt unter Linux denselben Handler ein; ein Bild holt Claude Code mit Strg+V', () => {
    expect(terminalKeysFor({ id: 'linux' })).toEqual({
      pasteImage: '\u0016',
      keyActionOf,
      mouseActionOf,
      droppedPathsText
    })
  })
})

describe('Tasten der Tabs im Terminal (app-rahmen/98, Entscheidung 25)', () => {
  it('Strg+Tab, Strg+Umschalt+Tab und Strg+Bild ab/auf gehen unter Windows und Linux nie an die CLI', () => {
    for (const id of ['win32', 'linux'] as const) {
      for (const terminal of ['session', 'shell'] as const) {
        const keys = terminalKeysFor({ id }, terminal)!
        for (const press of [
          key({ key: 'Tab', ctrlKey: true }),
          key({ key: 'Tab', ctrlKey: true, shiftKey: true }),
          key({ key: 'PageDown', ctrlKey: true }),
          key({ key: 'PageUp', ctrlKey: true }),
          // Tab nach links und rechts verschieben (app-rahmen/99).
          key({ key: 'PageUp', ctrlKey: true, shiftKey: true }),
          key({ key: 'PageDown', ctrlKey: true, shiftKey: true })
        ]) {
          expect(keys.keyActionOf(press, false)).toEqual({ kind: 'menu' })
        }
      }
    }
  })

  it('Strg+1 bis 9, Strg+T und Strg+W gehen im Terminal an die CLI', () => {
    for (const letter of ['1', '5', '9', 't', 'w']) {
      expect(keyActionOf(key({ key: letter, ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    }
  })

  it('Tab, Umschalt+Tab und Bild ab/auf ohne Strg bleiben beim Terminal', () => {
    expect(keyActionOf(key({ key: 'Tab' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'Tab', shiftKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'PageDown' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'Tab', ctrlKey: true, altKey: true }), false)).toEqual({ kind: 'pass' })
  })
})

describe('Tasten in der reinen Shell (hotkeys-anzeigen)', () => {
  it('F1 bleibt bei der Shell (etwa die Hilfe der PowerShell), nicht beim Menü', () => {
    for (const id of ['win32', 'linux'] as const) {
      const shell = terminalKeysFor({ id }, 'shell')!
      expect(shell.keyActionOf(key({ key: 'F1' }), false)).toEqual({ kind: 'pass' })
      expect(terminalKeysFor({ id })!.keyActionOf(key({ key: 'F1' }), false)).toEqual({ kind: 'menu' })
    }
  })

  it('die übrigen Tasten gelten wie im Terminal einer Session', () => {
    const shell = terminalKeysFor({ id: 'win32' }, 'shell')!
    expect(shell.keyActionOf(key({ key: 'v', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
    expect(shell.keyActionOf(key({ key: 'c', ctrlKey: true }), true)).toEqual({ kind: 'copy' })
    expect(shell.keyActionOf(key({ key: 'Enter', shiftKey: true }), false)).toEqual({ kind: 'send', data: '\n' })
    expect(shell.keyActionOf(key({ key: 'ArrowLeft', ctrlKey: true, altKey: true }), false)).toEqual({
      kind: 'menu'
    })
    expect(shell.keyActionOf(key({ key: 'G', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'menu' })
    expect(shell.pasteImage).toBe('\u001bv')
    expect(shell.mouseActionOf).toBe(mouseActionOf)
  })
})

describe('Dateien aus dem Windows-Explorer aufs Terminal', () => {
  it('fügt den Pfad ein, mit Anführungszeichen nur bei Leerzeichen, und trennt mit einem Leerzeichen', () => {
    expect(droppedPathsText(['C:\\Projekte\\a.txt'])).toBe('C:\\Projekte\\a.txt ')
    expect(droppedPathsText(['C:\\Meine Dateien\\b.md'])).toBe('"C:\\Meine Dateien\\b.md" ')
    expect(droppedPathsText(['C:\\x', 'D:\\y z'])).toBe('C:\\x "D:\\y z" ')
  })

  it('lässt leere Pfade weg: Dann kam nichts aus dem Dateisystem', () => {
    expect(droppedPathsText(['', ''])).toBe('')
  })
})

describe('Mausmeldungen im Mausmodus (T14)', () => {
  const operable = { fullscreen: true, attachState: 'running', hasKeys: true }

  it('ist nur im Vollbild mit laufendem attach bedienbar', () => {
    expect(terminalIsOperable(operable)).toBe(true)
    expect(terminalIsOperable({ ...operable, fullscreen: false })).toBe(false)
    expect(terminalIsOperable({ ...operable, attachState: 'ended' })).toBe(false)
  })

  it('hält die rechte Taste von claude fern, damit der Rechtsklick nur einmal einfügt', () => {
    expect(keepsRightButton({ button: 2 }, operable)).toBe(true)
    expect(keepsRightButton({ button: 0 }, operable)).toBe(false)
    expect(keepsRightButton({ button: 1 }, operable)).toBe(false)
  })

  it('lässt die rechte Taste durch, wo der Rechtsklick nichts tut', () => {
    expect(keepsRightButton({ button: 2 }, { ...operable, fullscreen: false })).toBe(false)
    expect(keepsRightButton({ button: 2 }, { ...operable, attachState: 'starting' })).toBe(false)
    expect(keepsRightButton({ button: 2 }, { ...operable, hasKeys: false })).toBe(false)
  })

  it('hält Bewegungen ohne Taste zurück, solange etwas markiert ist', () => {
    expect(keepsSelection({ buttons: 0 }, { hasKeys: true, hasSelection: true })).toBe(true)
  })

  it('lässt Bewegungen durch ohne Markierung, mit gedrückter Taste (Markieren) und ohne Tastenbelegung', () => {
    expect(keepsSelection({ buttons: 0 }, { hasKeys: true, hasSelection: false })).toBe(false)
    expect(keepsSelection({ buttons: 1 }, { hasKeys: true, hasSelection: true })).toBe(false)
    expect(keepsSelection({ buttons: 0 }, { hasKeys: false, hasSelection: true })).toBe(false)
  })
})
