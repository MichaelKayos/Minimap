import { describe, expect, it } from 'vitest'
import { approvalDiff, numberedLines, replaceOnce } from '@src/main/local-agent/text'
import { OWN_TOOL_LIMITS } from '@src/shared/local-agent/tools'

const lines = (count: number): string => Array.from({ length: count }, (_, index) => `zeile ${index + 1}`).join('\n')

describe('read_file schneidet Zeilen mit Nummern aus (G14)', () => {
  it('nummeriert ab 1 und zählt ein Zeilenende am Schluss nicht als Zeile', () => {
    expect(numberedLines('a\nb\n')).toBe('1\ta\n2\tb')
    expect(numberedLines('a\r\nb')).toBe('1\ta\n2\tb')
  })

  it('liest ohne limit höchstens 200 Zeilen und sagt, wie es weitergeht', () => {
    const shown = numberedLines(lines(450))
    expect(typeof shown).toBe('string')
    const rows = (shown as string).split('\n')
    expect(rows).toHaveLength(OWN_TOOL_LIMITS.readLines + 1)
    expect(rows[199]).toBe('200\tzeile 200')
    expect(rows.at(-1)).toBe('(lines 1-200 of 450; read on with offset=201)')
  })

  it('kappt auch ein größeres limit auf 200 Zeilen', () => {
    const rows = (numberedLines(lines(450), 1, 1000) as string).split('\n')
    expect(rows).toHaveLength(201)
  })

  it('beginnt bei offset und nimmt limit Zeilen', () => {
    expect(numberedLines(lines(10), 4, 2)).toBe('4\tzeile 4\n5\tzeile 5\n(lines 4-5 of 10; read on with offset=6)')
    expect(numberedLines(lines(10), 9, 5)).toBe('9\tzeile 9\n10\tzeile 10')
  })

  it('weist ein offset hinter der letzten Zeile ab', () => {
    expect(numberedLines(lines(3), 4)).toEqual({ reason: 'offset-out-of-range' })
    expect(numberedLines('', 2)).toEqual({ reason: 'offset-out-of-range' })
  })

  it('meldet eine leere Datei als Hinweis', () => {
    expect(numberedLines('')).toBe('(empty file)')
  })

  it('kürzt sehr lange Zeilen', () => {
    const shown = numberedLines('x'.repeat(5000)) as string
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
    const before = lines(20)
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
