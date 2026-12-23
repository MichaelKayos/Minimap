// Der Bericht der Veröffentlichungsprüfung (agent-driven-interactions/12, Q30, Q64): jede Prüfung steht mit ihrem
// Stand im Bericht, auch eine ausgelassene; Funktions- und Sicherheitsfehler sperren, Gestaltungshinweise nicht.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  blocksPublication,
  PUBLICATION_CHECKS,
  publicationReport,
  publicationReportSchema,
  severityOf
} from '@src/shared/interactions/publication-report'

describe('publicationReport', () => {
  it('nennt jede Prüfung, auch eine ausgelassene, mit ihrem Grund', () => {
    const report = publicationReport({
      paths: [],
      resources: [],
      answer: [],
      model: { skipped: 'not_applicable' },
      render: { skipped: 'unavailable' }
    })
    expect(report.checks.map((check) => check.check)).toEqual([...PUBLICATION_CHECKS])
    expect(report.checks.find((check) => check.check === 'model')).toEqual({
      check: 'model',
      status: 'skipped',
      skipped: 'not_applicable'
    })
    expect(report.checks.find((check) => check.check === 'render')).toEqual({
      check: 'render',
      status: 'skipped',
      skipped: 'unavailable'
    })
    expect(blocksPublication(report)).toBe(false)
  })

  it('sperrt bei einem Sicherheits- oder Funktionsfehler, nicht bei einem Gestaltungshinweis', () => {
    const hint = publicationReport({
      paths: [],
      resources: [{ kind: 'fixed_width', file: 'style.css' }],
      answer: [],
      model: { skipped: 'not_applicable' },
      render: { skipped: 'unavailable' }
    })
    expect(blocksPublication(hint)).toBe(false)
    expect(hint.checks.find((check) => check.check === 'resources')?.status).toBe('passed')
    expect(hint.findings).toEqual([{ check: 'resources', kind: 'fixed_width', severity: 'design', file: 'style.css' }])

    const foreign = publicationReport({
      paths: [],
      resources: [{ kind: 'foreign_resource', file: 'index.html' }],
      answer: [{ kind: 'no_answer_path' }],
      model: { skipped: 'not_applicable' },
      render: { skipped: 'unavailable' }
    })
    expect(blocksPublication(foreign)).toBe(true)
    expect(foreign.checks.filter((check) => check.status === 'failed').map((check) => check.check)).toEqual([
      'resources',
      'answer'
    ])
  })

  it('ordnet jeder Art eine feste Schwere zu', () => {
    expect(severityOf('path_escape')).toBe('security')
    expect(severityOf('linked_file')).toBe('security')
    expect(severityOf('foreign_resource')).toBe('security')
    expect(severityOf('missing_resource')).toBe('function')
    expect(severityOf('cycle')).toBe('function')
    expect(severityOf('overflow')).toBe('design')
  })

  it('übersteht den Weg als JSON und liest fremde Felder nicht mit', () => {
    const report = publicationReport({
      paths: [{ kind: 'linked_file', file: 'bild.png' }],
      resources: [],
      answer: [],
      model: { skipped: 'not_applicable' },
      render: [{ kind: 'overflow', width: 360 }]
    })
    const read = v.parse(publicationReportSchema, JSON.parse(JSON.stringify(report)))
    expect(read).toEqual(report)
    expect(
      v.is(publicationReportSchema, { ...report, findings: [{ check: 'paths', kind: 'frei', severity: 'design' }] })
    ).toBe(false)
  })
})
