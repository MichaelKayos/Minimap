// Die Dateien eines Pull Requests aus beiden Formen des Diffs (remote-control/12): GitHub nennt Pfad und Patch, Git
// schreibt Kopfzeilen.
import { describe, expect, it } from 'vitest'
import { changedFiles } from '@src/main/pull-requests/changed-files'

const file = (path: string, added: number, removed: number, lines: number, complete = true) => ({
  path,
  added,
  removed,
  lines,
  complete
})

describe('aus GitHub', () => {
  it('trennt nach der Dateiliste, auch wenn eine Zeile wie ein Pfad aussieht', () => {
    const diff = 'a.ts\n@@ -1 +1,2 @@\n-alt\n+b.ts\n+neu\nb.ts\n@@ -0,0 +1 @@\n+x'
    expect(changedFiles(diff, [file('a.ts', 2, 1, 4), file('b.ts', 1, 0, 2)])).toEqual([
      { path: 'a.ts', added: 2, removed: 1, patch: '@@ -1 +1,2 @@\n-alt\n+b.ts\n+neu', complete: true },
      { path: 'b.ts', added: 1, removed: 0, patch: '@@ -0,0 +1 @@\n+x', complete: true }
    ])
  })
  it('behält eine Datei ohne Patch zwischen zwei anderen und die Zahlen von GitHub', () => {
    const diff = 'a\n@@ -0,0 +1 @@\n+x\nbild.png\nc\n@@ -1 +0,0 @@\n-y'
    const files = [file('a', 1, 0, 2), file('bild.png', 0, 0, 0, false), file('c', 0, 1, 2)]
    expect(changedFiles(diff, files).map(({ path, patch, complete }) => [path, patch, complete])).toEqual([
      ['a', '@@ -0,0 +1 @@\n+x', true],
      ['bild.png', '', false],
      ['c', '@@ -1 +0,0 @@\n-y', true]
    ])
  })
})

describe('aus Git', () => {
  const names = (diff: string) => changedFiles(diff).map(({ path }) => path)

  it('zählt Zeilen und lässt die Kopfzeilen weg', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts',
      'index 111..222 100644',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -1,2 +1,2 @@ kopf',
      ' bleibt',
      '--- war ein Strich',
      '+++ ist ein Plus',
      '\\ No newline at end of file',
      'diff --git a/neu.md b/neu.md',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/neu.md',
      '@@ -0,0 +1 @@',
      '+eins',
      ''
    ].join('\n')
    expect(changedFiles(diff)).toEqual([
      {
        path: 'src/a.ts',
        added: 1,
        removed: 1,
        patch: '@@ -1,2 +1,2 @@ kopf\n bleibt\n--- war ein Strich\n+++ ist ein Plus\n\\ No newline at end of file',
        complete: true
      },
      { path: 'neu.md', added: 1, removed: 0, patch: '@@ -0,0 +1 @@\n+eins', complete: true }
    ])
  })
  it('nennt gelöschte, umbenannte und binäre Dateien', () => {
    const removed =
      'diff --git a/weg.ts b/weg.ts\ndeleted file mode 100644\n--- a/weg.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n'
    const renamed = 'diff --git a/alt.ts b/neu.ts\nsimilarity index 100%\nrename from alt.ts\nrename to neu.ts\n'
    const binary = 'diff --git a/a b.png b/a b.png\nindex 1..2 100644\nBinary files a/a b.png and b/a b.png differ\n'
    const files = changedFiles(removed + renamed + binary)
    expect(files.map(({ path, patch, complete }) => [path, patch !== '', complete])).toEqual([
      ['weg.ts', true, true],
      ['neu.ts', false, true],
      ['a b.png', false, false]
    ])
  })
  it('liest Pfade mit Leerzeichen und Umlauten so, wie Git sie schreibt', () => {
    expect(names('diff --git a/a b.md b/a b.md\n--- a/a b.md\t\n+++ b/a b.md\t\n@@ -0,0 +1 @@\n+x\n')).toEqual([
      'a b.md'
    ])
    const quoted = '"b/m\\303\\274ll \\"x\\".md"'
    expect(names(`diff --git "a/x" ${quoted}\n--- /dev/null\n+++ ${quoted}\n@@ -0,0 +1 @@\n+x\n`)).toEqual([
      'müll "x".md'
    ])
    expect(names('diff --git "a/\\303\\274.png" "b/\\303\\274.png"\nBinary files differ\n')).toEqual(['ü.png'])
  })
  it('hat ohne Änderung keine Datei', () => {
    expect(changedFiles('')).toEqual([])
  })
})
