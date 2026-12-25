// Der Bericht von fallow zur Grenze des App-Rahmens (oberflaechen-architektur/17), ohne fallow.
import { describe, expect, it } from 'vitest'
import { readBoundaryReport } from '../../../scripts/lib/app-frame-report.mjs'

const unexpected = 'Der Bericht von fallow architecture hat nicht den erwarteten Aufbau (boundary_violations fehlt).'

describe('readBoundaryReport', () => {
  it('nennt jeden Verstoß als Import von einer Datei in die andere', () => {
    const report = { boundary_violations: [{ from_path: 'src/a.ts', to_path: 'src/b.ts', line: 3 }] }
    expect(readBoundaryReport(JSON.stringify(report))).toEqual({ found: ['src/a.ts → src/b.ts'] })
    expect(readBoundaryReport('{"boundary_violations":[]}')).toEqual({ found: [] })
  })

  it.each(['', 'fallow: kaputt', '{"boundary_violations":['])(
    'meldet kaputtes JSON statt abzustürzen: „%s“',
    (text) => {
      expect(readBoundaryReport(text)).toEqual({ message: 'fallow architecture lieferte kein lesbares JSON.' })
    }
  )

  it.each(['{}', 'null', '{"boundary_violations":null}', '{"boundary_violations":{}}'])(
    'meldet ein fehlendes Feld statt abzustürzen: %s',
    (text) => {
      expect(readBoundaryReport(text)).toEqual({ message: unexpected })
    }
  )
})
