import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseClaudeRuntime, RESOLVE_SCRIPT, type ClaudeRuntime } from '../../../../../src/main/adapters/platform/darwin-runtime'

/** Ausgabe des Skripts und erwartete Laufzeit, auch für eine zweite Implementierung (technik/62). */
interface RuntimeCase {
  name: string
  output: string
  expected: ClaudeRuntime
}

const cases = JSON.parse(readFileSync(join(import.meta.dirname, '../../../../../src/main/adapters/platform/fixtures', 'darwin-runtime.json'), 'utf8')) as RuntimeCase[]

describe('Claude Code einmal aus der Login-Shell auflösen', () => {
  // Bei einem Weg über die Shell gelten die Variablen der Shell auch, etwa für die Einstellungen.
  it.each(cases)('$name', ({ output, expected }) => {
    expect(parseClaudeRuntime(output)).toEqual(expected)
  })

  it('fragt Art, Pfad und Variablen in einem Lauf ab', () => {
    expect(RESOLVE_SCRIPT).toContain('whence -w claude')
    expect(RESOLVE_SCRIPT).toContain('whence -p claude')
  })
})
