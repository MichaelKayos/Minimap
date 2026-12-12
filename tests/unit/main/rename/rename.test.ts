import { absolutePath, type SessionId } from '@src/shared/brands'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TerminalScreen } from '@src/shared/terminal'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import { useLanguage } from '@src/shared/i18n/current'
import { renameSession, type RenameDependencies } from '@src/main/rename'
import { sid, sids } from '@tests/fakes/session-id'

const line = '─'.repeat(60)

/** Der Bildschirm eines `claude attach` mit diesem Text in der Eingabe. */
function promptScreen(label: string, input: string): TerminalScreen {
  const rows = [`${'─'.repeat(40)} ${label} ─`, `❯ ${input}`.trimEnd(), line]
  return {
    rows: rows.map((text) => ({ text, solid: text })),
    cursorRow: 1,
    cursorColumn: 2 + input.length
  }
}

/** Ein `claude attach`, das Getipptes zeigt und bei Enter die Eingabe leert. */
function fakeTerminal(label = 'Alt') {
  const terminal = {
    input: '',
    written: [] as string[],
    attached: true,
    screen: async () => promptScreen(label, terminal.input),
    write(data: string): boolean {
      if (!terminal.attached) return false
      terminal.written.push(data)
      terminal.input = data === '\r' ? '' : terminal.input + data
      return true
    }
  }
  return terminal
}

interface Setup {
  /** Nach der ID, was `claude agents --json` sagt. */
  listed?: Record<string, ListedNow>
  continuedIn?: Record<string, SessionId>
  terminal?: ReturnType<typeof fakeTerminal>
  sessions?: { id: SessionId; cwd: string; replaces?: SessionId[] }[]
}

function setup({ listed = {}, continuedIn = {}, terminal, sessions }: Setup = {}) {
  /** Wie der Zugang in `terminals.ts`: je Session ein Umbenennen. */
  const renaming = new Set<SessionId>()
  return {
    beginRename: (sessionId: SessionId) => !renaming.has(sessionId) && !!renaming.add(sessionId),
    endRename: (sessionId: SessionId) => void renaming.delete(sessionId),
    sessionsOf: vi.fn(async () => sessions ?? [{ id: sid('eins'), cwd: '/projekt/unter' }]),
    listedAfresh: vi.fn(async (id: SessionId): Promise<ListedNow | undefined> => listed[id]),
    continuationOf: vi.fn(async (id: SessionId) => continuedIn[id]),
    isChanging: vi.fn(() => false),
    terminalOf: vi.fn(() => terminal),
    writeTitle: vi.fn(async () => {}),
    schedulePush: vi.fn(),
    pause: vi.fn(async () => {})
  } satisfies RenameDependencies
}

const rename = (deps: RenameDependencies, name = 'Neu', id = 'eins') =>
  renameSession(deps, absolutePath('/projekt'), sid(id), name)

const free: ListedNow = { location: 'background', status: 'free', name: 'Alt' }
const notFree = { ok: false, failure: { kind: 'busy', message: 'Geht, sobald die Session frei ist.' } }

describe('Umbenennen im Terminal der App', () => {
  it('tippt /rename in die eigene PTY und schickt es getrennt ab', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: free }, terminal })
    expect(await rename(deps)).toEqual({ ok: true })
    expect(terminal.written).toEqual(['/rename Neu', '\r'])
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('lässt aus dem Namen nichts durch, was etwas abschickt', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: free }, terminal })
    await rename(deps, 'a\rrm -rf x\n\u001b[201~b\\')
    expect(terminal.written).toEqual(['/rename a rm -rf x [201~b', '\r'])
  })

  it('tippt nichts bei leerem Namen', async () => {
    const terminal = fakeTerminal()
    const result = await rename(setup({ listed: { eins: free }, terminal }), ' \r\n ')
    expect(result).toEqual({ ok: false, failure: { kind: 'invalid-input', message: 'Der Name darf nicht leer sein.' } })
    expect(terminal.written).toEqual([])
  })

  // `/rename` wirkt auch mitten im Turn sofort (Versuche in sessions/20).
  it.each(['running', 'needs-you'] as const)('tippt /rename auch bei %s', async (status) => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: { ...free, status } }, terminal })
    expect(await rename(deps)).toEqual({ ok: true })
    expect(terminal.written).toEqual(['/rename Neu', '\r'])
  })

  it.each(['running', 'needs-you'] as const)(
    'tippt nichts bei %s, wenn das Terminal eine Erlaubnis-Abfrage zeigt',
    async (status) => {
      const terminal = fakeTerminal()
      terminal.screen = async () => ({
        rows: [' Do you want to proceed?', ' ❯ 1. Yes', '   2. No'].map((text) => ({ text, solid: text })),
        cursorRow: 1,
        cursorColumn: 3
      })
      const deps = setup({ listed: { eins: { ...free, status } }, terminal })
      expect((await rename(deps)).ok).toBe(false)
      expect(terminal.written).toEqual([])
    }
  )

  it('tippt nichts, wenn die frische Abfrage keinen Status nennt', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: { ...free, status: undefined } }, terminal })
    expect(await rename(deps)).toEqual(notFree)
    expect(terminal.written).toEqual([])
  })

  it('tippt nichts, wenn die Session laut Abfrage in einem Terminal läuft', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: { ...free, location: 'terminal' } }, terminal })
    expect(await rename(deps)).toEqual({
      ok: false,
      failure: { kind: 'elsewhere', message: 'Im Terminal /rename tippen.' }
    })
    expect(terminal.written).toEqual([])
  })

  it('tippt nichts, wenn die Session nicht mehr läuft', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ terminal })
    expect((await rename(deps)).ok).toBe(false)
    expect(terminal.written).toEqual([])
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('tippt nichts, wenn in der Eingabe schon Text steht', async () => {
    const terminal = fakeTerminal()
    terminal.input = 'angefangen'
    const result = await rename(setup({ listed: { eins: free }, terminal }))
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining('nicht leer') }
    })
    expect(terminal.written).toEqual([])
  })

  it('tippt nichts, wenn das Terminal eine andere Session zeigt', async () => {
    const terminal = fakeTerminal('Fremd')
    expect((await rename(setup({ listed: { eins: free }, terminal }))).ok).toBe(false)
    expect(terminal.written).toEqual([])
  })

  it('drückt kein Enter, wenn der Befehl nicht so in der Eingabe steht', async () => {
    const terminal = fakeTerminal()
    // Etwa der Vim-Modus: Die Tasten ergeben einen anderen Text.
    terminal.write = (data) => {
      terminal.written.push(data)
      terminal.input = 'ename Neu'
      return true
    }
    const result = await rename(setup({ listed: { eins: free }, terminal }))
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining('nicht abgeschickt') }
    })
    expect(terminal.written).toEqual(['/rename Neu'])
  })

  it('wartet, bis der getippte Befehl zu sehen ist', async () => {
    const terminal = fakeTerminal()
    let reads = 0
    const screen = terminal.screen
    terminal.screen = async () => {
      reads += 1
      return reads === 2 || reads === 3 ? promptScreen('Alt', '') : screen()
    }
    expect(await rename(setup({ listed: { eins: free }, terminal }))).toEqual({ ok: true })
    expect(terminal.written).toEqual(['/rename Neu', '\r'])
  })

  it('meldet, wenn der Befehl nach Enter noch dasteht', async () => {
    const terminal = fakeTerminal()
    terminal.write = (data) => {
      terminal.written.push(data)
      if (data !== '\r') terminal.input += data
      return true
    }
    const result = await rename(setup({ listed: { eins: free }, terminal }))
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining('im Vollbild prüfen') }
    })
    expect(terminal.written).toEqual(['/rename Neu', '\r'])
  })

  // xterm kann den neuen Namen im Rahmen verschoben zeigen, etwa nach Emojis.
  // Welche Session gemeint ist, stand schon vor Enter fest.
  it('braucht nach Enter nur die leere Eingabe, nicht den Namen im Rahmen', async () => {
    const terminal = fakeTerminal()
    const screen = terminal.screen
    terminal.screen = async () => (terminal.written.includes('\r') ? promptScreen('nach den Emojis─', '') : screen())
    expect(await rename(setup({ listed: { eins: free }, terminal }))).toEqual({ ok: true })
  })

  // Ein Wechsel der Anzeige heißt nicht, dass Enter angekommen ist.
  it('meldet keinen Erfolg, wenn nach Enter etwas anderes zu sehen ist', async () => {
    const terminal = fakeTerminal()
    const screen = terminal.screen
    terminal.screen = async () =>
      terminal.written.includes('\r') ? { rows: [], cursorRow: 0, cursorColumn: 0 } : screen()
    const result = await rename(setup({ listed: { eins: free }, terminal }))
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining('im Vollbild prüfen') }
    })
  })

  it('meldet, wenn das attach inzwischen weg ist', async () => {
    const terminal = fakeTerminal()
    terminal.attached = false
    expect((await rename(setup({ listed: { eins: free }, terminal }))).ok).toBe(false)
    expect(terminal.written).toEqual([])
  })

  it('tippt nichts, während die Session beendet wird', async () => {
    const terminal = fakeTerminal()
    const deps = setup({ listed: { eins: free }, terminal })
    deps.isChanging.mockReturnValue(true)
    expect((await rename(deps)).ok).toBe(false)
    expect(terminal.written).toEqual([])
  })
})

describe('Umbenennen einer Session, die nirgends läuft', () => {
  it('schreibt den Titel mit dem Arbeitsordner der Session', async () => {
    const deps = setup()
    expect(await rename(deps, ' Neu\n')).toEqual({ ok: true })
    expect(deps.writeTitle).toHaveBeenCalledExactlyOnceWith('eins', 'Neu', '/projekt/unter')
    expect(deps.schedulePush).toHaveBeenCalled()
  })

  it.each([
    [{ location: 'background' }, 'busy', 'Geht, sobald die App angehängt ist.'],
    [{ location: 'terminal' }, 'elsewhere', 'Im Terminal /rename tippen.'],
    [{ location: 'terminal', hostApp: 'desktop' }, 'elsewhere', 'Läuft in der Claude-Desktop-App, dort umbenennen.'],
    [{ location: 'terminal', hostApp: 'vscode' }, 'elsewhere', 'Läuft in VS Code, dort umbenennen.'],
    [{}, 'busy', 'Der Ort der Session ist noch unbekannt.']
  ] as const)('schreibt nicht, wenn sie inzwischen läuft: %o', async (listed, kind, message) => {
    const deps = setup({ listed: { eins: listed } })
    expect(await rename(deps)).toEqual({ ok: false, failure: { kind, message } })
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('schreibt nicht, wenn sie unter einer neuen ID läuft', async () => {
    const deps = setup({
      listed: { zwei: { location: 'background' } },
      continuedIn: { eins: sid('zwei') }
    })
    expect((await rename(deps)).ok).toBe(false)
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  // Nach `/bg` und Ende kann die Oberfläche noch die frühere ID nennen.
  it('benennt die Session unter ihrer heutigen ID um', async () => {
    const deps = setup({ sessions: [{ id: sid('zwei'), cwd: '/projekt', replaces: sids('eins') }] })
    await rename(deps)
    expect(deps.writeTitle).toHaveBeenCalledExactlyOnceWith('zwei', 'Neu', '/projekt')
    expect(deps.listedAfresh).toHaveBeenCalledWith('zwei')
  })

  it('schreibt nicht zu einer Session außerhalb der Umgebung', async () => {
    const deps = setup()
    expect((await rename(deps, 'Neu', 'fremd')).ok).toBe(false)
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('schreibt nicht, wenn während der Abfrage ein Fortsetzen beginnt', async () => {
    const deps = setup()
    deps.listedAfresh.mockImplementation(async () => {
      deps.isChanging.mockReturnValue(true)
      return undefined
    })
    expect((await rename(deps)).ok).toBe(false)
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('schreibt nicht, wenn die Abfrage scheitert, und nennt den Grund', async () => {
    const deps = setup()
    deps.listedAfresh.mockRejectedValue(new Error('kaputt'))
    expect(await rename(deps)).toEqual({ ok: false, failure: { kind: 'unexpected', message: 'kaputt' } })
    expect(deps.writeTitle).not.toHaveBeenCalled()
  })

  it('führt je Session nur ein Umbenennen zugleich aus', async () => {
    const deps = setup()
    const [first, second] = await Promise.all([rename(deps), rename(deps, 'Anders')])
    expect(first).toEqual({ ok: true })
    expect(second.ok).toBe(false)
    expect(deps.writeTitle).toHaveBeenCalledOnce()
  })
})

describe('Meldungen auf Englisch', () => {
  afterEach(() => useLanguage('de'))

  it('meldet in der Sprache der App', async () => {
    useLanguage('en')
    const terminal = fakeTerminal()
    expect(await rename(setup({ listed: { eins: free }, terminal }), ' ')).toEqual({
      ok: false,
      failure: { kind: 'invalid-input', message: 'The name must not be empty.' }
    })
    expect(await rename(setup({ listed: { eins: { ...free, status: undefined } }, terminal }))).toEqual({
      ok: false,
      failure: { kind: 'busy', message: 'Available once the session is ready.' }
    })
    expect(await rename(setup({ listed: { eins: { location: 'terminal', hostApp: 'vscode' } } }))).toEqual({
      ok: false,
      failure: { kind: 'elsewhere', message: 'Running in VS Code. Rename it there.' }
    })
  })

  it.each([
    [{ location: 'background' }, 'busy', 'Available once the session is open in Minimap.'],
    [{ location: 'terminal' }, 'elsewhere', 'Type /rename in the terminal.'],
    [{ location: 'terminal', hostApp: 'desktop' }, 'elsewhere', 'Running in the Claude desktop app. Rename it there.'],
    [{}, 'busy', 'The location of the session is not known yet.']
  ] as const)('nennt den Grund, wenn sie inzwischen läuft: %o', async (listed, kind, message) => {
    useLanguage('en')
    expect(await rename(setup({ listed: { eins: listed } }))).toEqual({ ok: false, failure: { kind, message } })
  })

  it('meldet eine volle Eingabe, einen nicht abgeschickten und einen unbestätigten Befehl', async () => {
    useLanguage('en')
    const full = fakeTerminal()
    full.input = 'angefangen'
    expect(await rename(setup({ listed: { eins: free }, terminal: full }))).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining("The session's input is not empty") }
    })

    const garbled = fakeTerminal()
    garbled.write = (data) => {
      garbled.written.push(data)
      garbled.input = 'ename Neu'
      return true
    }
    expect(await rename(setup({ listed: { eins: free }, terminal: garbled }))).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: expect.stringContaining('The command was not sent') }
    })

    const stuck = fakeTerminal()
    stuck.write = (data) => {
      stuck.written.push(data)
      if (data !== '\r') stuck.input += data
      return true
    }
    expect(await rename(setup({ listed: { eins: free }, terminal: stuck }))).toEqual({
      ok: false,
      failure: { kind: 'not-ready', message: 'Could not tell whether the command arrived. Check in full screen.' }
    })
  })
})
