// Fehler im Protokoll eines E2E-Falls (testarchitektur/75): Zeilen lesen und gegen die Erwartungen des Falls abgleichen.
import { describe, expect, it } from 'vitest'
import {
  caseErrorOutcome,
  carriedPastSkippedCase,
  fromApp,
  judgeErrors,
  parseMainLine,
  rendererError,
  verdictMessage,
  type ErrorExpectation,
  type LoggedError
} from '../../../scripts/lib/e2e-log-errors.mjs'

const loggerLine = (fields: Record<string, unknown>) => JSON.stringify({ at: '2026-12-17T08:27:13.652Z', ...fields })
const attachError: LoggedError = {
  source: 'main',
  operation: 'Session anhängen',
  message: 'Keine kurze ID für 00000000-0000-4000-8000-000000000009'
}
const trashError: LoggedError = { source: 'main', operation: 'In den Papierkorb: .minimap', message: 'EACCES' }

describe('parseMainLine', () => {
  it('liest eine Zeile des Loggers mit level error als Fehler mit Operation und Meldung', () => {
    const text = loggerLine({ level: 'error', operation: 'Session anhängen', type: 'Error', message: 'kaputt' })
    expect(parseMainLine('log', text)).toEqual({
      level: 'error',
      error: { source: 'main', operation: 'Session anhängen', message: 'kaputt' }
    })
  })

  it('nimmt warn als Warnung und info als gewöhnliche Zeile, ohne Fehler', () => {
    expect(parseMainLine('log', loggerLine({ level: 'warn', message: 'x' }))).toEqual({ level: 'warning' })
    expect(parseMainLine('log', loggerLine({ level: 'info', message: 'x' }))).toEqual({ level: 'log' })
  })

  it('zählt Text ohne JSON und Ausgaben von Electron über console.error nicht als Fehler des Loggers', () => {
    expect(parseMainLine('log', 'FITS beim Ziehen [29]')).toEqual({ level: 'log' })
    expect(parseMainLine('log', '42')).toEqual({ level: 'log' })
    expect(parseMainLine('error', '(node:7807) electron: Failed to load URL')).toEqual({ level: 'error' })
    expect(parseMainLine('warning', 'Achtung')).toEqual({ level: 'warning' })
  })

  it('übernimmt eine Zeile ohne Operation mit leerer Meldung, wenn sie fehlt', () => {
    expect(parseMainLine('log', loggerLine({ level: 'error' }))).toEqual({
      level: 'error',
      error: { source: 'main', message: '' }
    })
  })
})

describe('fromApp und rendererError', () => {
  it('zählt nur Meldungen der App, nicht die fremder Inhalte in Vorschau und Studio', () => {
    expect(fromApp('app://minimap/../package.json', 'app://minimap/index.html')).toBe(true)
    expect(fromApp('', 'app://minimap/index.html')).toBe(true)
    expect(fromApp(undefined, 'app://minimap/index.html')).toBe(true)
    expect(fromApp('minimap-studio://page/index.html', 'app://minimap/index.html')).toBe(false)
    expect(fromApp('', 'minimap-studio://page/index.html')).toBe(false)
    expect(fromApp('minimap-preview://abc/?v=1', 'app://minimap/index.html')).toBe(false)
  })

  it('behält die erste Zeile und die Adresse, wenn die Meldung sie nicht nennt', () => {
    expect(rendererError('Nicht abgefangener Fehler: Error: Probe\n    at eval', '')).toEqual({
      source: 'renderer',
      message: 'Nicht abgefangener Fehler: Error: Probe'
    })
    expect(rendererError('Failed to load resource: 404', 'app://minimap/x.png')).toEqual({
      source: 'renderer',
      message: 'Failed to load resource: 404',
      url: 'app://minimap/x.png'
    })
    expect(rendererError('Laden von app://minimap/x.png scheiterte', 'app://minimap/x.png')).not.toHaveProperty('url')
  })
})

describe('judgeErrors', () => {
  it('ohne Fehler und ohne Erwartung ist alles gut', () => {
    expect(judgeErrors([], [])).toEqual({ unexpected: [], missing: [] })
  })

  it('meldet einen Fehler, den keine Erwartung deckt', () => {
    expect(judgeErrors([attachError], [])).toEqual({ unexpected: [attachError], missing: [] })
  })

  it('eine Erwartung deckt jeden passenden Fehler, nach Teiltext oder Ausdruck in Operation und Meldung', () => {
    const expectations: ErrorExpectation[] = [{ source: 'main', operation: 'In den Papierkorb', message: /EACCES/ }]
    expect(judgeErrors([trashError, trashError], expectations)).toEqual({ unexpected: [], missing: [] })
  })

  it('die Quelle muss passen: eine Erwartung des Hauptprozesses deckt keinen Fehler der Oberfläche', () => {
    const renderer: LoggedError = { source: 'renderer', message: 'Session anhängen' }
    const verdict = judgeErrors([renderer], [{ source: 'main', message: 'Session anhängen' }])
    expect(verdict.unexpected).toEqual([renderer])
    expect(verdict.missing).toHaveLength(1)
  })

  it('eine Operation in der Erwartung passt nicht auf einen Fehler ohne Operation', () => {
    const plain: LoggedError = { source: 'main', message: 'x' }
    expect(judgeErrors([plain], [{ source: 'main', operation: 'y', optional: true }]).unexpected).toEqual([plain])
  })

  it('die Meldung einer Oberfläche passt samt Adresse', () => {
    const missingFile = rendererError('Failed to load resource: 404', 'app://minimap/../package.json')
    const verdict = judgeErrors([missingFile], [{ source: 'renderer', message: /404.*package\.json/ }])
    expect(verdict).toEqual({ unexpected: [], missing: [] })
  })

  it('eine verlangte Erwartung ohne Fehler fehlt, eine erlaubte nicht', () => {
    const required: ErrorExpectation = { source: 'main', operation: 'In den Papierkorb' }
    const allowed: ErrorExpectation = { source: 'main', operation: 'Status', optional: true, reason: 'claude fehlt' }
    expect(judgeErrors([], [required, allowed])).toEqual({ unexpected: [], missing: [required] })
  })
})

describe('verdictMessage', () => {
  it('ist leer, wenn alles stimmt', () => {
    expect(verdictMessage({ unexpected: [], missing: [] })).toEqual([])
  })

  it('nennt gleiche Fehler einmal mit Zahl, die Adresse, Fehler vor dem Fall und fehlende Erwartungen', () => {
    const lines = verdictMessage({
      unexpected: [
        attachError,
        attachError,
        { source: 'renderer', message: 'Failed to load resource', url: 'app://minimap/a.png' },
        { source: 'main', operation: 'Fenster laden', message: 'ERR_FAILED', beforeCase: true }
      ],
      missing: [{ source: 'main', operation: 'In den Papierkorb', message: /EACCES/ }]
    })
    expect(lines).toEqual([
      expect.stringContaining('Unerwartete Fehler im Protokoll'),
      '  [main] Session anhängen: Keine kurze ID für 00000000-0000-4000-8000-000000000009 (2×)',
      '  [renderer] Failed to load resource (app://minimap/a.png)',
      '  [main] Fenster laden: ERR_FAILED – vor dem Fall',
      'Erwartet, aber nicht aufgetreten:',
      '  [main] „In den Papierkorb“ /EACCES/'
    ])
  })
})

describe('caseErrorOutcome', () => {
  const base = { hasErrors: true, failedBefore: false, skipped: false, onlyWarn: false }

  it('lässt einen sonst grünen Fall mit unerwarteten Fehlern scheitern', () => {
    expect(caseErrorOutcome(base)).toBe('fail')
  })

  it('ohne Fehler geschieht nichts', () => {
    expect(caseErrorOutcome({ ...base, hasErrors: false })).toBe('none')
    expect(caseErrorOutcome({ ...base, hasErrors: false, skipped: true })).toBe('none')
  })

  it('meldet nur, wenn der Fall schon scheiterte oder MINIMAP_E2E_ERRORS=warn gilt', () => {
    expect(caseErrorOutcome({ ...base, failedBefore: true })).toBe('warn')
    expect(caseErrorOutcome({ ...base, onlyWarn: true })).toBe('warn')
  })

  it('meldet bei einem übersprungenen Fall (test.fixme oder test.skip zur Laufzeit) nur: Quarantäne bleibt Quarantäne', () => {
    expect(caseErrorOutcome({ ...base, skipped: true })).toBe('warn')
  })
})

describe('carriedPastSkippedCase', () => {
  it('reicht Fehler von vor dem Fall an den nächsten weiter und gibt die eigenen zum Melden', () => {
    const before: LoggedError = { ...attachError, beforeCase: true }
    expect(carriedPastSkippedCase([before, trashError])).toEqual({ carried: [before], own: [trashError] })
  })
})
