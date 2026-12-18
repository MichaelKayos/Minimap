import { it, expect } from 'vitest'
import { matchesPatch } from '@src/main/sessions/native-patch'

const marker = '\\ No newline at end of file'

it('prüft unveränderte Ränder, Zeilenposition und Kontext auch bei wiederholtem Inhalt', () => {
  const before = 'eins\nalt\nzwei\nalt\ndrei\n'
  const after = 'eins\nneu\nzwei\nalt\ndrei\n'
  expect(matchesPatch(before, after, '@@ -1,3 +1,3 @@\n eins\n-alt\n+neu\n zwei\n')).toBe(true)
  expect(matchesPatch(before, after, '@@ -2 +2 @@\n-alt\n+neu')).toBe(true)
  expect(matchesPatch(before, after, '@@ -4 +4 @@\n-alt\n+neu')).toBe(false)
  expect(matchesPatch(before, after, '@@ -2 +4 @@\n-alt\n+neu')).toBe(false)
  expect(matchesPatch(before, after, '@@ -1,3 +1,3 @@\n zwei\n-alt\n+neu\n zwei')).toBe(false)
  expect(matchesPatch(before, after + 'vier\n', '@@ -2 +2 @@\n-alt\n+neu')).toBe(false)
  expect(matchesPatch(before, after.replace('eins', 'vier'), '@@ -2 +2 @@\n-alt\n+neu')).toBe(false)
})

it('erhält mehrere Blöcke mit unterschiedlichen Zeilenzahlen und leeren Bereichen', () => {
  const before = 'a\nb\nc\nd\n'
  const after = 'x\na\nc\ne\nf\n'
  const diff = '@@ -0,0 +1 @@\n+x\n@@ -2 +2,0 @@\n-b\n@@ -4 +4,2 @@ Schluss\n-d\n+e\n+f\n'
  expect(matchesPatch(before, after, diff)).toBe(true)
  expect(matchesPatch(before, after, diff.replace('-2 +2,0', '-2 +1,0'))).toBe(false)
  expect(matchesPatch(before, after, diff.replace('-4 +4,2', '-1 +4,2'))).toBe(false)
})

it('unterscheidet LF, CRLF und eine fehlende letzte Zeilenschaltung', () => {
  const noLf = '@@ -1 +1 @@\n-alt\n' + marker + '\n+neu\n' + marker
  expect(matchesPatch('alt', 'neu', noLf)).toBe(true)
  expect(matchesPatch('alt\n', 'neu', noLf)).toBe(false)
  expect(matchesPatch('alt', 'neu', '@@ -1 +1 @@\n-alt\n+neu')).toBe(false)
  expect(matchesPatch('alt\r\n', 'neu\r\n', '@@ -1 +1 @@\n-alt\r\n+neu\r\n')).toBe(true)
  expect(matchesPatch('alt\r\n', 'neu\n', '@@ -1 +1 @@\n-alt\r\n+neu\r\n')).toBe(false)
  expect(matchesPatch('alt\n', 'alt', '@@ -1 +1 @@\n-alt\n+alt\n' + marker + '\n')).toBe(true)
  expect(matchesPatch('a\nalt', 'b\nalt', '@@ -1,2 +1,2 @@\n-a\n+b\n alt\n' + marker)).toBe(true)
})

it('prüft neue und entfernte Dateien mit und ohne Dateikopf', () => {
  const added =
    'diff --git a/f b/f\nnew file mode 100644\nindex 0000000..abcd123\n--- /dev/null\n+++ b/f\n@@ -0,0 +1 @@\n+a\n'
  expect(matchesPatch(null, 'a\n', added)).toBe(true)
  expect(matchesPatch('', 'a\n', added)).toBe(false)
  expect(
    matchesPatch(
      'a\n',
      null,
      'diff --git a/f b/f\ndeleted file mode 100644\n--- a/f\n+++ /dev/null\n@@ -1 +0,0 @@\n-a\n'
    )
  ).toBe(true)
  expect(matchesPatch('a\n', null, '@@ -1 +0,0 @@\n-a\n')).toBe(true)
  expect(matchesPatch(null, 'a\n', '@@ -0,0 +1 @@\n+a\n')).toBe(true)
  expect(matchesPatch('a\n', 'b\n', '--- a/f\n+++ b/f\n@@ -1 +1 @@\n-a\n+b\n')).toBe(true)
})

it('lehnt unvollständige, überlappende und unverständliche Patches ab', () => {
  const ok = '@@ -1 +1 @@\n-a\n+b\n'
  for (const diff of [
    '',
    '--- a/f\n',
    '-a\n+b',
    '@@ -1 +1 @@\n-a',
    ok + ok,
    ok + 'unknown',
    ok + '--- a/f\n+++ b/f',
    ok + '\0',
    ok.replace('-1', '-0'),
    ok.replace('-1', '-999999999999999999'),
    ok.replace('+1', '+1,2'),
    ok.replace('-a', '!a'),
    ok.replace('+b', '+c'),
    ok.replace('-1', '-1,0')
  ])
    expect(matchesPatch('a\n', 'b\n', diff)).toBe(false)
  expect(matchesPatch('a\n', 'a\n', ok)).toBe(false)
  expect(matchesPatch(null, '', '@@ -0,0 +0,0 @@')).toBe(false)
})
