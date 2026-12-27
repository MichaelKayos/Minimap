// Das Urteil von `quality:change` über `fallow audit --format json` (infrastructure/37). Der Aufbau folgt einem echten Bericht
// von fallow 3.54.0, die Befunde sind erfunden.
import { describe, expect, it } from 'vitest'
import { judgeAudit, judgeAuditRun } from '../../../scripts/lib/audit-report.mjs'

const estimated = {
  path: 'src/main/a.ts',
  name: 'geschaetzt',
  line: 74,
  cyclomatic: 12,
  cognitive: 7,
  exceeded: 'crap',
  effective_severity: 'warn',
  crap: 43.1,
  coverage_source: 'estimated',
  introduced: true
}
const inTest = {
  path: 'tests/unit/b.test.ts',
  name: 'sicher',
  line: 5,
  cyclomatic: 21,
  cognitive: 16,
  exceeded: 'all',
  effective_severity: 'warn',
  gate_exemption: 'test-file',
  crap: 80,
  coverage_source: 'estimated',
  introduced: true
}
const unusedFile = { path: 'src/main/c.ts', finding_id: 'dc1:x', introduced: true, effective_severity: 'error' }

type Parts = { verdict?: string; complexity?: object[]; styling?: object[]; dead?: object; clones?: object[] }
const report = ({ verdict = 'pass', complexity = [], styling = [], dead = {}, clones = [] }: Parts) => ({
  verdict,
  changed_files_count: 3,
  summary: { dead_code_issues: 0 },
  attribution: { gate: 'new-only', dead_code_inherited: 1, complexity_inherited: 34, styling_inherited: 2 },
  dead_code: { total_issues: 0, unused_files: [], workspace_diagnostics: [{ path: 'dist', kind: 'x' }], ...dead },
  duplication: { clone_groups: clones },
  complexity: { findings: complexity, styling_findings: styling }
})
const judge = (parts: Parts) => judgeAudit(JSON.stringify(report(parts)))

describe('judgeAudit', () => {
  it('trennt sichere neue Befunde von geschätzten, sichere zuerst, geerbte nur als Zahl', () => {
    const old = { ...inTest, name: 'geerbt', introduced: false }
    const { exit, message } = judge({
      verdict: 'fail',
      complexity: [estimated, old, inTest],
      dead: { unused_files: [unusedFile] }
    })
    expect(exit).toBe(1)
    const [certain, rest] = message.split('Nur aus geschätzter Coverage')
    expect(certain).toMatch(/^Neue Befunde \(2\):/)
    expect(certain).toContain('unused_files: src/main/c.ts')
    expect(certain).toContain('tests/unit/b.test.ts:5 sicher')
    expect(certain).not.toContain('geschaetzt')
    expect(rest).toContain('src/main/a.ts:74 geschaetzt')
    expect(message).toContain('Geerbte Befunde in den geänderten Dateien: 37')
    expect(message).not.toContain('geerbt (')
  })

  it('nur geschätzte Befunde lassen den Lauf nicht scheitern', () => {
    const { exit, message } = judge({ complexity: [estimated] })
    expect(exit).toBe(0)
    expect(message).toContain('nicht blockierend; die CI misst sie (1)')
    expect(message).not.toContain('Neue Befunde')
  })

  it('ein sicherer Befund in einer Testdatei scheitert, obwohl fallow ihn ausnimmt', () => {
    expect(judge({ verdict: 'pass', complexity: [inTest] }).exit).toBe(1)
  })

  it('CRAP aus gemessener oder unbekannter Coverage ist sicher', () => {
    expect(judge({ complexity: [{ ...estimated, coverage_source: 'istanbul' }] }).exit).toBe(1)
    expect(judge({ complexity: [{ ...estimated, coverage_source: undefined }] }).exit).toBe(1)
  })

  it('neue Zyklen, Grenzen und Duplikate stehen mit ihrem Ort unter den neuen Befunden', () => {
    const { exit, message } = judge({
      verdict: 'fail',
      dead: {
        circular_dependencies: [{ files: ['src/a.ts', 'src/b.ts'], introduced: true, effective_severity: 'error' }],
        boundary_violations: [{ from_path: 'src/a.ts', line: 3, to_zone: 'main', introduced: true }]
      },
      clones: [{ instances: [{ file: 'src/d.ts', start_line: 9 }], introduced: true, effective_severity: 'error' }]
    })
    expect(exit).toBe(1)
    expect(message).toContain('Neue Befunde (3):')
    expect(message).toContain('circular_dependencies: src/a.ts → src/b.ts')
    expect(message).toContain('boundary_violations: src/a.ts:3 to_zone=main')
    expect(message).toContain('duplication: src/d.ts:9')
  })

  it('Hinweise von fallow stehen in eigener Gruppe und blockieren wie bisher nicht', () => {
    const { exit, message } = judge({
      verdict: 'warn',
      styling: [
        { path: 'src/x.vue', line: 61, code: 'css-duplicate-block', effective_severity: 'warn', introduced: true }
      ]
    })
    expect(exit).toBe(0)
    expect(message).toContain(
      'Hinweise von fallow, nicht blockierend (1):\n  styling: src/x.vue:61 code=css-duplicate-block'
    )
  })

  it('ein „fail“ von fallow ohne bekannten Befund bleibt ein Fehlschlag', () => {
    const { exit, message } = judge({ verdict: 'fail' })
    expect(exit).toBe(1)
    expect(message).toContain('fallow meldet „fail“')
  })

  it('ein unlesbarer oder unvollständiger Bericht ist ein Werkzeugfehler', () => {
    expect(judgeAudit('').exit).toBe(2)
    expect(judgeAudit('{"error":true}').exit).toBe(2)
    const { complexity: _, ...without } = report({})
    expect(judgeAudit(JSON.stringify(without)).exit).toBe(2)
  })

  it('ohne geänderte oder mit ausgelassener Analyse fehlen Abschnitte zu Recht', () => {
    const { complexity: _, ...without } = report({})
    const skipped = { ...without, summary: { complexity_skipped: true } }
    expect(judgeAudit(JSON.stringify(skipped)).exit).toBe(0)
    expect(judgeAudit(JSON.stringify({ ...without, changed_files_count: 0 })).exit).toBe(0)
  })
})

describe('judgeAuditRun', () => {
  const clean = JSON.stringify(report({}))

  it('urteilt nach dem Bericht, wenn fallow mit 0 oder 1 endet', () => {
    expect(judgeAuditRun({ status: 0, stdout: clean }).exit).toBe(0)
    expect(judgeAuditRun({ status: 0, stdout: JSON.stringify(report({ complexity: [inTest] })) }).exit).toBe(1)
    expect(judgeAuditRun({ status: 1, stdout: clean }).exit).toBe(1)
    expect(judgeAuditRun({ status: 1, stdout: '' }).exit).toBe(2)
  })

  it('jeder andere Ausgang ist ein Werkzeugfehler und nennt die Ausgabe', () => {
    expect(judgeAuditRun({ status: 2, stdout: 'kaputte Konfiguration' })).toEqual({
      exit: 2,
      message: 'fallow audit ist gescheitert (Exit 2): kaputte Konfiguration'
    })
    expect(judgeAuditRun({ status: null, stdout: '' }).exit).toBe(2)
    expect(judgeAuditRun({ status: null, stdout: '', error: new Error('ENOENT') }).message).toContain('ENOENT')
  })
})
