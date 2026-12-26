import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import type { Subagent } from '@src/shared/session'
import {
  canOpen,
  hasFailed,
  footerOrigin,
  isStarting,
  pulseDelay,
  PULSE_MS,
  startStatusText,
  startTitle,
  subagentCount,
  subagentTooltip,
  tileOrigin,
  tileOriginLine,
  tileSummary,
  tileSurface
} from '@src/renderer/src/sessions/session-facts'
import { ask, attachBuild, fail, finish, reach, startBuild } from '@src/renderer/src/sessions/start-steps'

const fresh = startBuild(0, { name: 'Wunschname' })
const done = finish(startBuild(0), 10)
const attach = attachBuild(0)

describe('isStarting und hasFailed', () => {
  it('eine neue Session startet bis zum ersten Bild, eine geöffnete nie', () => {
    expect(isStarting(fresh)).toBe(true)
    expect(isStarting(done)).toBe(false)
    expect(isStarting(attach)).toBe(false)
    expect(isStarting(undefined)).toBe(false)
  })

  it('gescheitert ist ein Aufbau mit Fehler oder der Start ohne ID', () => {
    expect(hasFailed(fail(attach, 'weg', 1), false)).toBe(true)
    expect(hasFailed(attach, false)).toBe(false)
    expect(hasFailed(undefined, true)).toBe(true)
    expect(hasFailed(undefined, false)).toBe(false)
  })

  it('wartet die Vorbereitung auf Zustimmung, ist der Aufbau nicht gescheitert', () => {
    const asking = ask(startBuild(0), ['npm ci'], 1)
    expect(hasFailed(asking, false)).toBe(false)
    // Die neue Session ohne ID trägt die Frage auch als Fehler ihres Starts.
    expect(hasFailed(asking, true)).toBe(false)
    expect(startStatusText(undefined, asking, { starting: true, failed: hasFailed(asking, false) })).toBe('startet')
  })
})

describe('startStatusText', () => {
  it('„gescheitert“ nur, wenn ein Start scheiterte', () => {
    const failed = fail(fresh, 'kaputt', 1)
    expect(startStatusText(undefined, failed, { starting: true, failed: true })).toBe('gescheitert')
    // Scheitert nur das Anhängen einer laufenden Session, bleibt ihr Status.
    expect(startStatusText('running', fail(attach, 'weg', 1), { starting: false, failed: true })).toBe('läuft')
  })

  it('„startet“, bis die Erkennung den Status einer neuen Session kennt; kein „–“ dazwischen', () => {
    expect(startStatusText(undefined, fresh, { starting: true, failed: false })).toBe('startet')
    expect(startStatusText('free', fresh, { starting: true, failed: false })).toBe('startet')
    expect(startStatusText(undefined, done, { starting: false, failed: false })).toBe('startet')
    expect(startStatusText('free', done, { starting: false, failed: false })).toBe('frei')
  })

  it('sonst das Wort zum Status, leer ohne Status', () => {
    expect(startStatusText('needs-you', undefined, { starting: false, failed: false })).toBe('braucht dich')
    expect(startStatusText(undefined, attach, { starting: false, failed: false })).toBe('')
  })
})

describe('startTitle', () => {
  it('der Titel geht vor, dann der gewünschte Name', () => {
    expect(startTitle(session({ title: 'Tests' }), fresh, true)).toBe('Tests')
    expect(startTitle(session(), fresh, false)).toBe('Wunschname')
  })

  it('eine neue Session heißt „Neue Session“, nie „–“', () => {
    expect(startTitle(undefined, startBuild(0), false)).toBe('Neue Session')
    expect(startTitle(session(), undefined, true)).toBe('Neue Session')
  })

  it('eine unbenannte Session heißt wie überall nach ihrer letzten Nachricht', () => {
    const unnamed = session({ lastMessage: 'Ich habe die Tests angesehen und zwei Fehler gefunden.' })
    const title = startTitle(unnamed, attach, false)
    expect(title).toMatch(/^Unbenannte Session: Ich habe die Tests angesehen und/)
    expect(startTitle(unnamed, undefined, false)).toBe(title)
    expect(startTitle(session(), undefined, false)).toBe('Unbenannte Session')
  })
})

describe('tileSurface', () => {
  const surface = (fields: Partial<Parameters<typeof tileSurface>[0]>) =>
    tileSurface({ hasSurface: true, build: undefined, failed: false, queued: false, ...fields })

  it('ohne Fläche nichts', () => {
    expect(tileSurface({ hasSurface: false, build: fail(attach, 'x', 1), failed: true, queued: true })).toBeUndefined()
  })

  it('scheitert das Anhängen, „Verbinden gescheitert“ mit Knopf', () => {
    expect(surface({ build: fail(attach, 'weg', 1), failed: true })).toEqual({
      text: 'Verbinden gescheitert',
      retry: true
    })
    const drawing = fail(reach(attach, 'drawing', 1), 'weg', 2)
    expect(surface({ build: drawing, failed: true })).toEqual({ text: 'Verbinden gescheitert', retry: true })
  })

  it('scheitert ein früherer Schritt des Starts, nennt sie den Schritt', () => {
    expect(surface({ build: fail(fresh, 'kaputt', 1), failed: true })).toEqual({
      text: 'Startordner konnte nicht geprüft werden',
      retry: true
    })
  })

  it('der Fehler geht dem Warten vor, das Warten dem Schritt', () => {
    expect(surface({ build: fail(attach, 'weg', 1), failed: true, queued: true })?.retry).toBe(true)
    expect(surface({ build: attach, queued: true })).toEqual({ text: 'Wartet auf Verbindung …', retry: false })
    expect(surface({ queued: true })).toEqual({ text: 'Wartet auf Verbindung …', retry: false })
  })

  it('ohne Aufbau verbindet es, mit Aufbau der laufende Schritt, mit Bild nichts', () => {
    expect(surface({})).toEqual({ text: 'Terminal wird verbunden …', retry: false })
    expect(surface({ build: reach(attach, 'drawing', 1) })).toEqual({
      text: 'Claude Code wird geladen …',
      retry: false
    })
    expect(surface({ build: done })).toBeUndefined()
  })

  it('ohne Aufbau, aber gescheitert (Start ohne ID): kein Knopf ohne Aufbau', () => {
    expect(surface({ failed: true })).toEqual({ text: 'Terminal wird verbunden …', retry: false })
  })
})

describe('tileOrigin', () => {
  it('ohne Herkunft und nicht im Hintergrund nichts, statt „–“', () => {
    expect(tileOrigin({}, false)).toBe('')
    expect(tileOrigin({ location: 'terminal' }, false)).toBe('')
  })

  it('mit Herkunft oder im Hintergrund das Wort der Kopfzeile', () => {
    expect(tileOrigin({ origin: 'vscode' }, false)).toBe('VS Code')
    expect(tileOrigin({ location: 'background' }, false)).toBe('Hintergrund')
    expect(tileOrigin({ origin: 'cli', location: 'background' }, false)).toBe('CLI · Hintergrund')
  })

  it('eine Session des Autopiloten trägt den Zusatz „automatisch“, auch ohne Herkunft', () => {
    expect(tileOrigin({ origin: 'cli', location: 'background', automatic: true }, false)).toBe(
      'CLI · Hintergrund · automatisch'
    )
    expect(tileOrigin({ automatic: true }, false)).toBe('automatisch')
  })

  it('eine startende Session zeigt keine', () => {
    expect(tileOrigin({ origin: 'app', location: 'background' }, true)).toBe('')
  })
})

describe('footerOrigin', () => {
  it('außerhalb eines Worktrees das Wort der Herkunft, ohne Angabe nichts statt „–“ (sessions/65)', () => {
    expect(footerOrigin({ origin: 'cli', location: 'background', automatic: true }, false)).toBe(
      'CLI · Hintergrund · automatisch'
    )
    expect(footerOrigin({ location: 'background' }, false)).toBe('Hintergrund')
    expect(footerOrigin({}, false)).toBe('')
    expect(footerOrigin({ location: 'terminal' }, false)).toBe('')
  })

  it('im Worktree statt der Herkunft nur „automatisch“, sonst nichts', () => {
    expect(footerOrigin({ origin: 'cli', location: 'background', automatic: true }, true)).toBe('automatisch')
    expect(footerOrigin({ origin: 'cli', location: 'background' }, true)).toBe('')
  })
})

describe('tileSummary', () => {
  it('sagt, wo die Session läuft: anderes Fenster, anderes Programm, Terminal', () => {
    expect(tileSummary({ location: 'app' })).toEqual({
      kind: 'elsewhere',
      note: 'In einem anderen Fenster offen.',
      text: ''
    })
    expect(tileSummary({ location: 'terminal', hostApp: 'vscode' })?.kind).toBe('elsewhere')
    expect(tileSummary({ location: 'terminal', hostApp: 'vscode' })?.note).toMatch(/Hier nur zum Lesen\.$/)
    expect(tileSummary({ location: 'terminal' })).toEqual({
      kind: 'elsewhere',
      note: 'Läuft in einem Terminal.',
      text: ''
    })
  })

  it('zeigt auch bei einer Session, die anderswo läuft, ihre letzten Nachrichten', () => {
    expect(tileSummary({ location: 'app', recentMessages: ['Eins', 'Zwei'] })).toEqual({
      kind: 'elsewhere',
      note: 'In einem anderen Fenster offen.',
      text: 'Eins\nZwei'
    })
  })

  it('läuft sie nirgends mehr, ihre letzten Nachrichten, ohne Verlauf den Satz dazu', () => {
    expect(tileSummary({ location: 'nowhere', recentMessages: ['Eins', 'Zwei'] })).toEqual({
      kind: 'transcript',
      text: 'Eins\nZwei'
    })
    expect(tileSummary({ location: 'nowhere' })).toEqual({ kind: 'transcript', text: 'Kein Verlauf vorhanden.' })
  })

  it('im Hintergrund oder ohne Ort nichts', () => {
    expect(tileSummary({ location: 'background' })).toBeUndefined()
    expect(tileSummary({})).toBeUndefined()
  })
})

describe('pulseDelay', () => {
  it('nur „braucht dich“ atmet, im Takt der Wanduhr', () => {
    expect(pulseDelay('running', 1000)).toBeUndefined()
    expect(pulseDelay(undefined, 1000)).toBeUndefined()
    expect(pulseDelay('needs-you', 1000)).toBe('-1000ms')
    expect(pulseDelay('needs-you', PULSE_MS * 3 + 500)).toBe('-500ms')
    expect(pulseDelay('needs-you', PULSE_MS)).toBe('0ms')
  })
})

describe('Subagents in der Kopfzeile', () => {
  const agents: Subagent[] = [
    { id: 'a1', name: 'Explore · Dateien suchen', status: 'running' },
    { id: 'a2', name: '<img src=x onerror="document.title=1">', status: 'finished' },
    { id: 'a3', name: '  ', status: 'unknown' }
  ]

  it('die Zahl, leer ohne Subagents', () => {
    expect(subagentCount(undefined)).toBe('')
    expect(subagentCount([])).toBe('')
    expect(subagentCount(agents.slice(0, 1))).toBe('1 Subagent')
    expect(subagentCount(agents)).toBe('3 Subagents')
  })

  it('der Tooltip: je Zeile Name und Status, Namen als Text, ohne Namen „Subagent“', () => {
    expect(subagentTooltip(undefined)).toBeUndefined()
    expect(subagentTooltip(agents)).toBe(
      [
        'Explore · Dateien suchen · läuft',
        '<img src=x onerror="document.title=1"> · fertig',
        'Subagent · unbekannt'
      ].join('\n')
    )
  })
})

describe('canOpen (architecture/78)', () => {
  it('geht auf, sobald der Ort der Session bekannt ist, als Terminal, Leseansicht oder nirgends', () => {
    expect(canOpen(session({ location: 'app' }))).toBe(true)
    expect(canOpen(session({ location: 'terminal' }))).toBe(true)
    expect(canOpen(session({ location: 'nowhere' }))).toBe(true)
    expect(canOpen(session({ location: undefined }))).toBe(false)
  })
})

describe('tileOriginLine (infrastructure/24)', () => {
  it('mit Symbol erklärt der Tooltip die Herkunft, ohne Symbol wiederholt er das Wort', () => {
    const background = tileOriginLine({ location: 'background' }, false)
    expect(background).toMatchObject({ icon: 'layers', text: 'Hintergrund' })
    expect(background!.title).not.toBe('Hintergrund')
    expect(tileOriginLine({ automatic: true }, false)).toEqual({
      icon: undefined,
      text: 'automatisch',
      title: 'automatisch'
    })
  })

  it('native Sessions und Kacheln ohne Herkunft zeigen keine', () => {
    expect(tileOriginLine({ location: 'background', kind: 'native' }, false)).toBeUndefined()
    expect(tileOriginLine({}, false)).toBeUndefined()
  })
})

// remote-control/46
it('öffnet eine native Session auch ohne bekannten Ort, eine im Terminal erst mit ihm', () => {
  expect(canOpen({ location: undefined, kind: 'native' })).toBe(true)
  expect(canOpen({ location: undefined, kind: 'terminal' })).toBe(false)
  expect(canOpen({ location: 'nowhere', kind: 'terminal' })).toBe(true)
})
