import { describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { nativeEvent } from '@src/shared/sessions/native-session'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import {
  firstChangedLine,
  outputEvidence,
  reviewFor,
  reviewTargets
} from '@src/renderer/src/sessions/native-review-targets'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
function fileRow(sequence: number, tool: object): NativeRow {
  const event = parse(nativeEvent, {
    sessionId,
    runId: 'run',
    sequence,
    kind: 'tool',
    tool: { actionId: 'a' + sequence, action: 'file', status: 'completed', provenance: 'provider', ...tool }
  })
  return { id: 'e' + sequence, kind: 'event', event, hadFailure: false }
}

describe('Belegsprünge in das vorhandene Review', () => {
  it('kennt nur geänderte Dateien dieser Session, die letzte Änderung zählt', () => {
    const rows = [
      fileRow(2, { target: 'src/parse.ts', cwd: '/repo' }),
      fileRow(3, { target: '/repo/src/other.ts' }),
      fileRow(4, { target: 'src/parse.ts', cwd: '/repo' }),
      fileRow(5, { target: 'src/gone.ts', change: 'deleted' }),
      fileRow(6, { action: 'command', target: 'npm test' }),
      fileRow(7, { action: 'read', target: 'src/read.ts' })
    ]
    expect(reviewTargets(rows)).toEqual([
      { path: 'src/parse.ts', sequence: 4 },
      { path: '/repo/src/other.ts', sequence: 3 }
    ])
  })

  it('ordnet eine Pfadangabe nur an ganzen Segmenten zu, nie als Ziel zum Öffnen', () => {
    const targets = reviewTargets([fileRow(2, { target: 'C:\\repo\\src\\parse.ts' })])
    expect(reviewFor('src/parse.ts', targets)).toBe(2)
    expect(reviewFor('./src/parse.ts', targets)).toBe(2)
    expect(reviewFor('parse.ts', targets)).toBe(2)
    expect(reviewFor('rse.ts', targets)).toBeUndefined()
    expect(reviewFor('lib/parse.ts', targets)).toBeUndefined()
    expect(reviewFor(undefined, targets)).toBeUndefined()
    // Zwei geänderte Dateien gleichen Namens: kein Sprung statt eines falschen.
    const twins = reviewTargets([fileRow(2, { target: 'a/index.ts' }), fileRow(3, { target: 'b/index.ts' })])
    expect(reviewFor('index.ts', twins)).toBeUndefined()
    expect(reviewFor('b/index.ts', twins)).toBe(3)
  })

  it('liest die erste geänderte Zeile der neuen Fassung aus dem Diff', () => {
    expect(firstChangedLine('--- a/x\n+++ b/x\n@@ -17,3 +17,3 @@\n a\n-b\n+c\n')).toBe(18)
    expect(firstChangedLine('@@ -0,0 +1,2 @@\n+a\n+b\n')).toBe(1)
    expect(firstChangedLine('@@ -4 +4 @@ name\n-a\n+b')).toBe(4)
    expect(firstChangedLine('+ohne Kopf')).toBeUndefined()
  })

  it('findet in einer Testausgabe die erste Fundstelle einer geänderten Datei', () => {
    const targets = reviewTargets([
      fileRow(2, { target: 'src/parse.ts' }),
      fileRow(3, { target: 'tests/parse.test.ts' })
    ])
    const output = 'FAIL node_modules/x.js:3\n  at tests/parse.test.ts:12:5\nErwartet ["A", "", "C"]'
    expect(outputEvidence(output, targets)).toEqual({ path: 'tests/parse.test.ts', line: 12, sequence: 3 })
    expect(outputEvidence('C:\\repo\\src\\parse.ts:7 kaputt', targets)).toEqual({
      path: 'src/parse.ts',
      line: 7,
      sequence: 2
    })
    expect(outputEvidence('Alles grün', targets)).toBeUndefined()
  })
})
