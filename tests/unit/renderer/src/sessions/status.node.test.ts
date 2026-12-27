import { afterEach, describe, expect, it } from 'vitest'
import { originOfEntrypoint, type Session } from '@src/shared/session'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  originIcon,
  originTitle,
  originWord,
  sessionStatusTitle,
  statusCountWord,
  switcherDetail,
  waitingWord
} from '@src/renderer/src/sessions/status'

type Where = Pick<Session, 'origin' | 'location' | 'automatic'>

describe('Herkunft aus dem entrypoint', () => {
  it.each([
    ['claude-desktop', 'app'],
    ['claude-desktop-3p', 'app'],
    ['claude-vscode', 'vscode'],
    ['cli', 'cli'],
    ['sdk-cli', 'cli']
  ])('%s ist %s', (entrypoint, origin) => {
    expect(originOfEntrypoint(entrypoint)).toBe(origin)
  })

  it('fehlt, wenn nichts Lesbares dasteht', () => {
    for (const value of [undefined, null, '', 7, {}]) {
      expect(originOfEntrypoint(value)).toBeUndefined()
    }
  })
})

describe('Angabe der Herkunft in Kachel, Kopfzeile, Auswahl und Umschalter', () => {
  const cases: [string, Where, string, string | undefined][] = [
    ['App, auch wenn sie läuft', { origin: 'app', location: 'terminal' }, 'App', 'app'],
    ['App im Hintergrund', { origin: 'app', location: 'app' }, 'App', 'app'],
    ['VS Code', { origin: 'vscode', location: 'terminal' }, 'VS Code', 'code'],
    ['CLI in Minimap', { origin: 'cli', location: 'app' }, 'CLI', 'terminal'],
    ['CLI im fremden Terminal', { origin: 'cli', location: 'terminal' }, 'CLI', 'terminal'],
    ['CLI, beendet', { origin: 'cli', location: 'nowhere' }, 'CLI', 'terminal'],
    ['CLI im Hintergrund', { origin: 'cli', location: 'background' }, 'CLI · Hintergrund', 'terminal'],
    ['App im Hintergrund (bg)', { origin: 'app', location: 'background' }, 'App · Hintergrund', 'app'],
    ['unbekannt', {}, '–', undefined],
    ['unbekannt, beendet', { location: 'nowhere' }, '–', undefined],
    ['unbekannt im Hintergrund', { location: 'background' }, 'Hintergrund', 'layers'],
    [
      'vom Autopilot gestartet, im Hintergrund',
      { origin: 'cli', location: 'background', automatic: true },
      'CLI · Hintergrund · automatisch',
      'terminal'
    ],
    [
      'vom Autopilot gestartet, beendet',
      { origin: 'cli', location: 'nowhere', automatic: true },
      'CLI · automatisch',
      'terminal'
    ],
    ['vom Autopilot gestartet, Herkunft unbekannt', { automatic: true }, 'automatisch', undefined]
  ]

  it.each(cases)('%s', (_name, session, word, icon) => {
    expect(originWord(session)).toBe(word)
    expect(originIcon(session)).toBe(icon)
  })

  it('erklärt die Herkunft im Tooltip', () => {
    expect(originTitle({ origin: 'app' })).toBe('Herkunft: in der Claude-Desktop-App gestartet.')
    expect(originTitle({ origin: 'vscode' })).toBe('Herkunft: in der VS-Code-Erweiterung gestartet.')
    expect(originTitle({ origin: 'cli', location: 'background' })).toBe(
      'Herkunft: im Terminal gestartet. Läuft im Hintergrund.'
    )
    expect(originTitle({})).toBe('Herkunft unbekannt.')
  })
})

describe('Zweite Zeile im Umschalter', () => {
  it('nennt Herkunft und Modell, eine wartende Session ihre letzte Nachricht', () => {
    expect(switcherDetail({ origin: 'vscode', location: 'terminal', model: 'claude-sonnet-5-5' })).toBe(
      'VS Code · claude-sonnet-5-5'
    )
    expect(switcherDetail({ origin: 'cli', location: 'background' })).toBe('CLI · Hintergrund')
    expect(switcherDetail({ origin: 'app', model: 'm', status: 'needs-you', lastMessage: 'Weiter?' })).toBe('Weiter?')
    expect(switcherDetail({ origin: 'app', model: 'm', status: 'needs-you' })).toBe('App · m')
  })
})

describe('Herkunft auf Englisch', () => {
  afterEach(() => setLanguage('de'))

  it('nennt Wort und Tooltip in der Sprache der App', () => {
    setLanguage('en')
    expect(originWord({ origin: 'cli', location: 'background' })).toBe('CLI · Background')
    expect(originWord({ origin: 'cli', location: 'background', automatic: true })).toBe('CLI · Background · automatic')
    expect(originTitle({ origin: 'vscode' })).toBe('Origin: started in the VS Code extension.')
    expect(originTitle({ origin: 'app', location: 'background' })).toBe(
      'Origin: started in the Claude desktop app. Running in the background.'
    )
    expect(originTitle({})).toBe('Origin unknown.')
  })
})

describe('Zähler über dem Raster (app-rahmen/21)', () => {
  afterEach(() => setLanguage('de'))

  it('passt das Wort an die Zahl an', () => {
    expect(statusCountWord('needs-you', 1)).toBe('braucht dich')
    expect(statusCountWord('needs-you', 2)).toBe('brauchen dich')
    expect(statusCountWord('running', 1)).toBe('läuft')
    expect(statusCountWord('running', 3)).toBe('laufen')
    expect(statusCountWord('free', 4)).toBe('frei')
  })

  it('auch auf Englisch', () => {
    setLanguage('en')
    expect(statusCountWord('needs-you', 1)).toBe('needs you')
    expect(statusCountWord('needs-you', 2)).toBe('need you')
    expect(statusCountWord('running', 3)).toBe('running')
  })
})

describe('Worauf eine Session wartet (E1)', () => {
  afterEach(() => setLanguage('de'))

  it('übersetzt bekannte Gründe und nennt andere in den Worten der CLI', () => {
    expect(waitingWord({ status: 'needs-you', waitingFor: 'permission prompt' })).toBe('wartet auf deine Erlaubnis')
    expect(waitingWord({ status: 'needs-you', waitingFor: 'input needed' })).toBe('wartet auf deine Eingabe')
    expect(waitingWord({ status: 'needs-you', waitingFor: 'plan review' })).toBe('wartet auf: plan review')
    setLanguage('en')
    expect(waitingWord({ status: 'needs-you', waitingFor: 'permission prompt' })).toBe('waiting for your permission')
  })

  it('nur bei braucht dich, und nur mit Grund', () => {
    expect(waitingWord({ status: 'running', waitingFor: 'permission prompt' })).toBeUndefined()
    expect(waitingWord({ status: 'needs-you' })).toBeUndefined()
    expect(waitingWord({ status: 'needs-you', waitingFor: 'toString' })).toBe('wartet auf: toString')
  })

  it('hängt den Grund an den Satz aus dem Glossar', () => {
    expect(sessionStatusTitle({ status: 'needs-you', waitingFor: 'permission prompt' })).toMatch(
      /^braucht dich: .+\nwartet auf deine Erlaubnis$/
    )
    expect(sessionStatusTitle({ status: 'free' })).toMatch(/^frei: /)
    expect(sessionStatusTitle({})).toBeUndefined()
  })
})

it('nennt am Limit des Kontos den Zeitpunkt, sonst nur das Limit (mehrere-konten/10)', () => {
  const at = new Date()
  at.setHours(23, 59, 0, 0)
  const session = { status: 'needs-you', waitingFor: 'rate-limited', limitUntil: at.getTime() } as const
  expect(waitingWord(session)).toBe('Limit bis 23:59')
  expect(sessionStatusTitle(session)).toMatch(/\nLimit bis 23:59$/)
  at.setDate(at.getDate() + 2)
  expect(waitingWord({ ...session, limitUntil: at.getTime() })).toMatch(/^Limit bis \d+\. .+23:59$/)
  expect(waitingWord({ status: 'needs-you', waitingFor: 'rate-limited' })).toBe('Limit erreicht')
  expect(waitingWord({ ...session, status: 'free' })).toBeUndefined()
})
