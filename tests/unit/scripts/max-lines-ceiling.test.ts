// Der Deckel für `max-lines` (codebase-quality/89): das Urteil mit erfundenen Pfaden, ohne ESLint.
import { describe, expect, it } from 'vitest'
import { judgeMaxLines, judgeMissingMaxLinesReport, maxLinesFiles } from '../../../scripts/lib/max-lines-ceiling.mjs'

describe('maxLinesFiles', () => {
  it('nennt je Datei mit max-lines-Warnung den Pfad, sortiert und einmal', () => {
    const results = [
      { filePath: 'src/b.ts', messages: [{ ruleId: 'max-lines' }, { ruleId: 'max-lines' }] },
      { filePath: 'src/x.ts', messages: [{ ruleId: 'no-undef' }] },
      { filePath: 'src/a.ts', messages: [{ ruleId: null }, { ruleId: 'max-lines' }] }
    ]
    expect(maxLinesFiles(results)).toEqual(['src/a.ts', 'src/b.ts'])
  })
})

describe('judgeMaxLines', () => {
  const files = ['src/a.ts', 'src/b.ts']

  it('gleich dem Deckel ist in Ordnung', () => {
    expect(judgeMaxLines(files, 2)).toMatchObject({ status: 'ok', exit: 0 })
  })

  it('über dem Deckel scheitert und nennt die Dateien', () => {
    const verdict = judgeMaxLines(files, 1)
    expect(verdict.status).toBe('over')
    expect(verdict.exit).toBe(1)
    expect(verdict.message).toContain('src/a.ts')
    expect(verdict.message).toContain('src/b.ts')
  })

  it('unter dem Deckel rät, ihn zu senken, ohne zu scheitern', () => {
    const verdict = judgeMaxLines(files, 3)
    expect(verdict.status).toBe('lower')
    expect(verdict.exit).toBe(0)
    expect(verdict.message).toContain('auf 2 senken')
    expect(verdict.message).not.toContain('error')
  })

  it('bei 0 rät, die Regel scharf zu stellen', () => {
    const verdict = judgeMaxLines([], 1)
    expect(verdict).toMatchObject({ status: 'lower', exit: 0 })
    expect(verdict.message).toContain('`max-lines` in eslint.config.js auf `error` stellen')
  })
})

describe('judgeMissingMaxLinesReport', () => {
  it('lokal ein Hinweis ohne Fehler', () => {
    expect(judgeMissingMaxLinesReport(false)).toMatchObject({ status: 'unmeasured', exit: 0 })
    expect(judgeMissingMaxLinesReport()).toMatchObject({ exit: 0 })
  })

  it('in der CI ein Fehler, der auf npm run lint verweist', () => {
    const verdict = judgeMissingMaxLinesReport(true)
    expect(verdict).toMatchObject({ status: 'unmeasured', exit: 1 })
    expect(verdict.message).toContain('npm run lint')
  })
})
