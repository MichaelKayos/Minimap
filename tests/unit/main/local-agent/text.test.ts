import { describe, expect, it } from 'vitest'
import { approvalDiff, numberedLines, replaceOnce } from '@src/main/local-agent/text'
import { OWN_TOOL_LIMITS } from '@src/shared/local-agent/tools'

const lines = (from: number, count: number): string[] =>
  Array.from({ length: count }, (_, index) => `zeile ${from + index}`)

describe('read_file nummeriert einen Ausschnitt (G14)', () => {
  it('nummeriert ab offset', () => {
    expect(numberedLines({ lines: ['a', 'b'], more: false, total: 2 })).toBe('1\ta\n2\tb')
    expect(numberedLines({ lines: lines(9, 2), more: false, total: 10 }, 9)).toBe('9\tzeile 9\n10\tzeile 10')
  })

  it('sagt, wie es weitergeht, mit der Zahl aller Zeilen, wenn sie bekannt ist', () => {
    const known = (numberedLines({ lines: lines(1, 200), more: true, total: 450 }) as string).split('\n')
    expect(known).toHaveLength(OWN_TOOL_LIMITS.readLines + 1)
    expect(known[199]).toBe('200\tzeile 200')
    expect(known.at(-1)).toBe('(lines 1-200 of 450; read on with offset=201)')
    expect(numberedLines({ lines: lines(4, 2), more: true, total: 10 }, 4)).toBe(
      '4\tzeile 4\n5\tzeile 5\n(lines 4-5 of 10; read on with offset=6)'
    )
    expect(numberedLines({ lines: lines(4, 2), more: true }, 4)).toBe(
      '4\tzeile 4\n5\tzeile 5\n(lines 4-5; more follow; read on with offset=6)'
    )
  })

  it('weist ein offset hinter der letzten Zeile ab', () => {
    expect(numberedLines({ lines: [], more: false, total: 3 }, 4)).toEqual({ reason: 'offset-out-of-range' })
    expect(numberedLines({ lines: [], more: false, total: 0 }, 2)).toEqual({ reason: 'offset-out-of-range' })
    expect(numberedLines({ lines: [], more: false }, 4)).toEqual({ reason: 'offset-out-of-range' })
  })

  it('meldet eine leere Datei als Hinweis', () => {
    expect(numberedLines({ lines: [], more: false, total: 0 })).toBe('(empty file)')
  })

  it('kürzt sehr lange Zeilen', () => {
    const shown = numberedLines({ lines: ['x'.repeat(5000)], more: false, total: 1 }) as string
    expect(shown).toBe(`1\t${'x'.repeat(OWN_TOOL_LIMITS.lineLength)}…`)
  })
})

describe('edit_file ersetzt old genau einmal (G14)', () => {
  it('ersetzt das eine Vorkommen', () => {
    expect(replaceOnce('eins zwei drei', 'zwei', '2')).toBe('eins 2 drei')
  })

  it('weist ein fehlendes old ab', () => {
    expect(replaceOnce('eins', 'zwei', '2')).toEqual({ reason: 'old-not-found' })
  })

  it('weist ein mehrdeutiges old ab, auch überlappend', () => {
    expect(replaceOnce('a b a', 'a', 'c')).toEqual({ reason: 'old-ambiguous' })
    expect(replaceOnce('aaa', 'aa', 'b')).toEqual({ reason: 'old-ambiguous' })
  })

  it('weist gleiches old und new ab', () => {
    expect(replaceOnce('eins', 'eins', 'eins')).toEqual({ reason: 'no-change' })
  })

  it('nimmt old mit \\n auch in einer Datei mit Windows-Zeilenenden', () => {
    expect(replaceOnce('a\r\nb\r\nc', 'a\nb', 'x\ny')).toBe('x\r\ny\r\nc')
  })

  it('ersetzt $-Muster wörtlich', () => {
    expect(replaceOnce('wert', 'wert', '$&$1')).toBe('$&$1')
  })
})

describe('Diff für die Freigabe', () => {
  it('zeigt eine Änderung mit drei Zeilen Umgebung und Kopf', () => {
    const before = lines(1, 20).join('\n')
    const after = before.replace('zeile 10', 'zehn')
    expect(approvalDiff('a.txt', before, after).split('\n')).toEqual([
      '--- a/a.txt',
      '+++ b/a.txt',
      '@@ -7,7 +7,7 @@',
      ' zeile 7',
      ' zeile 8',
      ' zeile 9',
      '-zeile 10',
      '+zehn',
      ' zeile 11',
      ' zeile 12',
      ' zeile 13'
    ])
  })

  it('zeigt eine neue Datei als lauter neue Zeilen', () => {
    expect(approvalDiff('neu.md', undefined, '# Titel\ntext\n')).toBe(
      '--- /dev/null\n+++ b/neu.md\n@@ -0,0 +1,2 @@\n+# Titel\n+text'
    )
    expect(approvalDiff('leer.md', undefined, '')).toBe('--- /dev/null\n+++ b/leer.md\n@@ -0,0 +1,0 @@')
  })

  it('zählt Zeilen am Anfang der Datei richtig', () => {
    expect(approvalDiff('a', 'x\ny', 'z\ny').split('\n').slice(2)).toEqual(['@@ -1,2 +1,2 @@', '-x', '+z', ' y'])
  })
})
