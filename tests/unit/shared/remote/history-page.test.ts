import { describe, expect, it } from 'vitest'
import { historyPage, MESSAGE_CHARS, PAGE_CHARS, PAGE_ENTRIES, withoutFullPaths } from '@src/shared/remote/history-page'
import type { HistoryEntry } from '@src/shared/session'
import { said } from '@tests/fakes/session-history'

const many = (count: number, text = 'x') => said(...Array.from({ length: count }, (_, index) => `${index} ${text}`))

describe('eine Seite des Verlaufs', () => {
  it('reicht vom Ende so weit zurück, wie Einträge und Zeichen erlauben', () => {
    expect(historyPage([])).toEqual({ from: 0, entries: [] })
    expect(historyPage(many(3))).toEqual({ from: 0, entries: many(3) })
    const page = historyPage(many(1000))
    expect(page.from).toBe(1000 - PAGE_ENTRIES)
    expect(page.entries).toEqual(many(1000).slice(-PAGE_ENTRIES))
    expect(JSON.stringify(historyPage(many(1000, 'y'.repeat(3000)))).length).toBeLessThan(PAGE_CHARS + 1000)
  })

  it('schließt lückenlos an und endet am Anfang', () => {
    const all = many(250, 'z'.repeat(900))
    let found: HistoryEntry[] = []
    let before = all.length
    while (before > 0) {
      const page = historyPage(all, before)
      expect(page.from).toBeLessThan(before)
      found = [...page.entries, ...found]
      before = page.from
    }
    expect(found).toEqual(all)
    expect(historyPage(all, 0)).toEqual({ from: 0, entries: [] })
    expect(historyPage(all, 9999).from + historyPage(all, 9999).entries.length).toBe(all.length)
  })

  it('kürzt eine einzelne riesige Nachricht und nimmt sie trotzdem auf', () => {
    const { entries } = historyPage(said('a'.repeat(5_000_000)))
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ text: expect.stringMatching(/a…$/) })
    expect(JSON.stringify(entries).length).toBeLessThan(MESSAGE_CHARS + 100)
  })
})

it.each([
  ['/home/ich/geheim/notiz.md', '…/notiz.md'],
  ['cd /home/ich/projekt && npm test', 'cd …/projekt && npm test'],
  ['cat "C:\\Users\\ich\\a.txt" \\\\server\\teil\\b.txt', 'cat "…/a.txt" …/b.txt'],
  ['--out=/home/ich/x.log file:///home/ich/y.html', '--out=…/x.log …/y.html'],
  ['cat "C:\\Users\\A B\\Kunde X\\a.ts" && ls', 'cat "…/a.ts" && ls'],
  ["cp '/home/ich/Kunde X/a b.ts' src/", "cp '…/a b.ts' src/"],
  ['node "--out=/home/ich/Kunde X/x.log"', 'node "--out=…/x.log"'],
  ['cat /home/ich/Kunde\\ X/a.ts', 'cat …/a.ts'],
  ['cat /home/ich/"Kunde X"/a.ts', 'cat …/a.ts'],
  ['type C:\\Users\\A B\\Kunde X\\a.ts', 'type …/a.ts'],
  ['cc -I/home/ich/kunde/include a.c', 'cc -I…/include a.c'],
  // Abgeschnitten: Das schließende Zeichen fehlt.
  ['cat "/home/ich/Kunde X/lang…', 'cat "…/lang…'],
  ['bash -c "cat \\"/home/ich/Kunde X/a.ts\\""', 'bash -c "cat \\"…/""'],
  ['git commit -m "Pfad" src/a.ts', 'git commit -m "Pfad" src/a.ts'],
  ['src/main/app.ts', 'src/main/app.ts'],
  ['https://example.org/a/b', 'https://example.org/a/b'],
  ['~/.config/x/y ../a/b', '~/.config/x/y ../a/b']
])('nennt keinen vollen Pfad des Rechners: %s', (target, short) => {
  expect(withoutFullPaths(target)).toBe(short)
  const [entry] = historyPage([{ kind: 'tool', name: 'Bash', subagent: false, target }]).entries
  expect(entry).toMatchObject({ target: short })
})

it.each([
  ['C:\\Users\\A B\\Kunde X\\a.ts', '…/a.ts'],
  ['/home/ich/Kunde X/Datei eins.ts', '…/Datei eins.ts'],
  ['\\\\server\\Kunde X\\a.ts', '…/a.ts'],
  ["/home/ich/Kunde (X)/it's/a.ts", '…/a.ts'],
  ['src/Kunde X/a.ts', 'src/Kunde X/a.ts']
])('kürzt das Ziel eines Werkzeugs mit Pfad als Ganzes: %s', (target, short) => {
  const [entry] = historyPage([{ kind: 'tool', name: 'Read', subagent: false, target }]).entries
  expect(entry).toMatchObject({ target: short })
})
