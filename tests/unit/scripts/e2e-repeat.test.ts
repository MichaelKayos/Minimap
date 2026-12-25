// Die Wiederholung mit Trace (testarchitektur/73): In der CI läuft der erste Durchgang ohne Trace; gescheiterte Fälle laufen
// danach einzeln noch einmal mit Trace, nur zur Diagnose. Die Wiederholung macht den Lauf nie grün.
import { describe, expect, it } from 'vitest'
import type { Case, Verdict } from '../../../scripts/lib/e2e-expected.mjs'
import {
  REPEAT_LIMIT,
  planLine,
  readRepeats,
  repeatLines,
  repeatOutcome,
  repeatPlan,
  tracePasses
} from '../../../scripts/lib/e2e-repeat.mjs'

const failedCase = (title: string): Case => ({
  id: `id-${title}`,
  file: 'jobs/07-backlog-steuern/ticket.e2e.mjs',
  title,
  path: `jobs/07-backlog-steuern/ticket.e2e.mjs › Backlog steuern › ${title}`
})

const verdict = (overrides: Partial<Verdict>): Verdict => ({
  listed: 3,
  passed: 2,
  missing: [],
  notRun: [],
  skipped: [],
  failed: [failedCase('legt ein Ticket an')],
  quarantined: [],
  outside: [],
  contract: [],
  invalid: [],
  interventions: [],
  ...overrides
})

describe('tracePasses', () => {
  it('fährt mit `wiederholung` den ersten Durchgang ohne Trace und wiederholt mit Trace', () => {
    expect(tracePasses('wiederholung')).toEqual({ first: '0', repeat: '1' })
  })

  it('lässt jede andere Einstellung für den ersten Durchgang stehen und wiederholt nicht', () => {
    expect(tracePasses(undefined)).toEqual({ first: undefined, repeat: undefined })
    expect(tracePasses('')).toEqual({ first: '', repeat: undefined })
    expect(tracePasses('1')).toEqual({ first: '1', repeat: undefined })
    expect(tracePasses('0')).toEqual({ first: '0', repeat: undefined })
    expect(tracePasses('film')).toEqual({ first: 'film', repeat: undefined })
  })
})

describe('repeatPlan', () => {
  it('wiederholt nur die gescheiterten Fälle, nicht die fehlenden, nicht gelaufenen oder übersprungenen', () => {
    const notRun = failedCase('nach dem roten Fall')
    expect(repeatPlan(verdict({ notRun: [notRun], missing: [notRun], skipped: [notRun] }))).toEqual({
      cases: [failedCase('legt ein Ticket an')]
    })
  })

  it('wiederholt nicht ohne gescheiterten Fall oder ohne Urteil', () => {
    expect(repeatPlan(verdict({ failed: [] }))).toEqual({ reason: 'none' })
    expect(repeatPlan(undefined)).toEqual({ reason: 'none' })
  })

  it('wiederholt nicht bei Fehlern außerhalb der Fälle, Abweichungen vom Vertrag oder unlesbarem Bericht', () => {
    expect(repeatPlan(verdict({ outside: ['Worker teardown timeout'] }))).toEqual({ reason: 'beyond-cases' })
    expect(repeatPlan(verdict({ contract: ['sessions:list'] }))).toEqual({ reason: 'beyond-cases' })
    expect(repeatPlan(verdict({ invalid: ['result'] }))).toEqual({ reason: 'beyond-cases' })
  })

  it('wiederholt bis zur Grenze, darüber keinen Fall', () => {
    const many = (count: number) => Array.from({ length: count }, (_, index) => failedCase(`Fall ${index}`))
    expect(repeatPlan(verdict({ failed: many(REPEAT_LIMIT) }))).toEqual({ cases: many(REPEAT_LIMIT) })
    expect(repeatPlan(verdict({ failed: many(REPEAT_LIMIT + 1) }))).toEqual({
      reason: 'too-many',
      count: REPEAT_LIMIT + 1
    })
  })
})

describe('repeatOutcome', () => {
  it('ist rot, wenn der Fall einzeln wieder scheitert', () => {
    expect(repeatOutcome(verdict({ listed: 1, passed: 0 }))).toBe('red')
  })

  it('wackelt, wenn jeder gelistete Fall einzeln besteht', () => {
    expect(repeatOutcome(verdict({ listed: 1, passed: 1, failed: [] }))).toBe('flaky')
  })

  it('lief nicht, wenn nichts gelistet ist, ein Fall fehlt oder etwas außerhalb der Fälle stand', () => {
    expect(repeatOutcome(verdict({ listed: 0, passed: 0, failed: [] }))).toBe('not-run')
    expect(repeatOutcome(verdict({ listed: 1, passed: 0, failed: [], missing: [failedCase('x')] }))).toBe('not-run')
    expect(repeatOutcome(verdict({ listed: 1, passed: 1, failed: [], outside: ['Absturz'] }))).toBe('not-run')
    expect(repeatOutcome(undefined)).toBe('not-run')
  })
})

describe('planLine', () => {
  it('nennt den Grund, aus dem nicht wiederholt wird', () => {
    expect(planLine({ reason: 'none' })).toBeUndefined()
    expect(planLine({ reason: 'beyond-cases' })).toContain('außerhalb der Fälle')
    expect(planLine({ reason: 'too-many', count: 14 })).toContain(`14 Fälle gescheitert, mehr als ${REPEAT_LIMIT}`)
    expect(planLine({ cases: [failedCase('a')] })).toContain('1 Fall einzeln mit Trace')
  })
})

describe('repeatLines', () => {
  it('nennt je Fall das Ergebnis und sagt, dass der Lauf rot bleibt', () => {
    const lines = repeatLines([
      { path: 'a › rot', outcome: 'red', output: 'playwright-fake-1-wiederholung-1' },
      { path: 'a › wackelt', outcome: 'flaky', output: 'playwright-fake-1-wiederholung-2' },
      { path: 'a › lief nicht', outcome: 'not-run', output: 'playwright-fake-1-wiederholung-3' },
      { path: 'a › ohne Zeit', outcome: 'skipped', output: '' }
    ])
    expect(lines[0]).toContain('der Lauf bleibt rot')
    expect(lines).toContain('  Auch einzeln rot: a › rot (Trace in playwright-fake-1-wiederholung-1/)')
    expect(lines).toContain('  Wackelt (einzeln grün, ohne Trace): a › wackelt')
    expect(lines).toContain('  Einzeln nicht gelaufen: a › lief nicht (playwright-fake-1-wiederholung-3/)')
    expect(lines).toContain('  Nicht wiederholt (Zeit für Wiederholungen aufgebraucht): a › ohne Zeit')
  })
})

describe('readRepeats', () => {
  it('liest die Zusammenfassung der Wiederholung, ungültige Einträge fallen weg', () => {
    const entry = { path: 'a › rot', outcome: 'red', output: 'playwright-fake-1-wiederholung-1' }
    expect(readRepeats({ cases: [entry, { path: 'x', outcome: 'grün' }, 'kaputt'] })).toEqual([entry])
    expect(readRepeats(undefined)).toEqual([])
    expect(readRepeats({ cases: 'kaputt' })).toEqual([])
  })
})
