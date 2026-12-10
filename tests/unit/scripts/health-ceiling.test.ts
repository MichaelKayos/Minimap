// Der Deckel für Komplexität und CRAP (codebase-quality/62): das Urteil mit erfundenen Zahlen, ohne fallow.
import { describe, expect, it } from 'vitest'
import { judgeHealth } from '../../../scripts/lib/health-ceiling.mjs'

const summary = (found: number, matched = 100) => ({
  summary: { functions_above_threshold: found, istanbul_matched: matched },
  findings: [{ path: 'src/a.ts', line: 3, name: 'zuViel' }]
})

describe('judgeHealth', () => {
  it('gleich dem Deckel ist in Ordnung', () => {
    expect(judgeHealth(summary(41), 41)).toMatchObject({ status: 'ok', exit: 0 })
  })

  it('über dem Deckel scheitert und nennt die Zahlen', () => {
    const verdict = judgeHealth(summary(42), 41)
    expect(verdict.status).toBe('over')
    expect(verdict.exit).toBe(1)
    expect(verdict.message).toContain('src/a.ts:3 zuViel')
    expect(verdict.message).toContain('42')
    expect(verdict.message).toContain('41')
  })

  it('unter dem Deckel rät, ihn zu senken, ohne zu scheitern', () => {
    const verdict = judgeHealth(summary(39), 41)
    expect(verdict.status).toBe('lower')
    expect(verdict.exit).toBe(0)
    expect(verdict.message).toContain('auf 39 senken')
    expect(verdict.message).not.toContain('ohne Deckel')
  })

  it('bei 0 rät, jeden Befund als Fehler zu werten', () => {
    const verdict = judgeHealth(summary(0), 1)
    expect(verdict).toMatchObject({ status: 'lower', exit: 0 })
    expect(verdict.message).toContain('ohne Deckel als Fehler werten')
  })

  it('ohne gemessene Coverage wird lokal nicht geprüft', () => {
    expect(judgeHealth(summary(93, 0), 41)).toMatchObject({ status: 'unmeasured', exit: 0 })
    expect(judgeHealth(summary(93, 0), 41, false)).toMatchObject({ status: 'unmeasured', exit: 0 })
  })

  it('ohne gemessene Coverage scheitert es in der CI und verweist auf npm test', () => {
    const verdict = judgeHealth(summary(93, 0), 41, true)
    expect(verdict).toMatchObject({ status: 'unmeasured', exit: 1 })
    expect(verdict.message).toContain('npm test')
  })

  it('mit gemessener Coverage ändert die CI nichts', () => {
    expect(judgeHealth(summary(41), 41, true)).toMatchObject({ status: 'ok', exit: 0 })
  })
})
