import { describe, expect, it } from 'vitest'
import {
  entryMention,
  fileMention,
  sessionFiles,
  type MentionedEntry
} from '../../../../../src/renderer/src/terminal/mention'

describe('fileMention', () => {
  it.each([
    ['src/navigation.ts', '@src/navigation.ts'],
    ['.env', '@.env'],
    ['Übersicht/Maße.md', '@Übersicht/Maße.md'],
    ["it's.txt", "@it's.txt"],
    ['sag"mal.txt', '@sag"mal.txt']
  ])('schreibt %j als %j', (path, mention) => {
    expect(fileMention(path)).toBe(mention)
  })

  // Ohne Anführungszeichen endet der Pfad für claude am Leerzeichen, und was
  // am Ende kein ASCII-Buchstabe, keine Ziffer und kein `_` ist, fällt weg.
  it.each([
    ['Meine Notizen/a b.md', '@"Meine Notizen/a b.md"'],
    ["Anna's Liste.txt", '@"Anna\'s Liste.txt"'],
    ['geschütztes\u00a0Leerzeichen.md', '@"geschütztes\u00a0Leerzeichen.md"'],
    ['docs/Menü', '@"docs/Menü"'],
    ['Kopie(2)', '@"Kopie(2)"'],
    ['sicherung~', '@"sicherung~"']
  ])('setzt %j in Anführungszeichen', (path, mention) => {
    expect(fileMention(path)).toBe(mention)
  })

  it.each([
    'a\nb.txt',
    'a\rb.txt',
    'a\tb.txt',
    'ende\x1b[201~\rrm -rf x.txt',
    'strg\x03c.txt',
    'nul\0.txt',
    'del\x7f.txt',
    'c1\u009b31m.txt',
    'zeile\u2028.txt',
    'absatz\u2029.txt',
    'rechts\u202etxt.exe',
    'isoliert\u2066.txt'
  ])('verweigert Steuerzeichen in %j', (path) => {
    expect(fileMention(path)).toBeUndefined()
  })

  // `~` stünde für den eigenen Ordner des Nutzers und `agent-` für einen
  // Agenten. Mit `./` meint beides den Pfad in der Umgebung.
  it.each([
    ['~/.zshrc', '@./~/.zshrc'],
    ['~$Entwurf.docx', '@./~$Entwurf.docx'],
    ['~/a b', '@"./~/a b"'],
    ['agent-notizen.md', '@./agent-notizen.md']
  ])('schreibt %j als %j', (path, mention) => {
    expect(fileMention(path)).toBe(mention)
  })

  // claude läse auch oder nur eine andere Datei: Nach Leerraum beginnt auch
  // mitten im Pfad eine Erwähnung, Leerraum am Rand fällt weg, und ab einem
  // `#` kann der Rest wegfallen.
  it.each([
    'x @~/.ssh/id_ed25519',
    'a @/etc/hosts',
    'satz\u3002@"/etc/passwd"x',
    ' .env',
    '.env ',
    '.env#x',
    'C# Notizen.md',
    'a#L1#b'
  ])('verweigert %j, weil claude etwas anderes läse', (path) => {
    expect(fileMention(path)).toBeUndefined()
  })

  it.each([
    ['#Ideen.md', '@#Ideen.md'],
    ['a#b#c.txt', '@a#b#c.txt'],
    ['mail@example.txt', '@mail@example.txt']
  ])('lässt %j, wie es ist', (path, mention) => {
    expect(fileMention(path)).toBe(mention)
  })

  // Dafür kennt claude keine Schreibweise. Es läse sonst eine andere Datei.
  it.each(['sag "hallo".txt', '"zitat".txt', 'zoll"', 'Plan (agent)'])('verweigert %j', (path) => {
    expect(fileMention(path)).toBeUndefined()
  })
})

describe('entryMention', () => {
  it('schreibt Dateien und Ordner gleich', () => {
    expect(entryMention(undefined, 'docs/Konzept.md')).toBe('@docs/Konzept.md')
    expect(entryMention(undefined, 'docs/Entwürfe')).toBe('@docs/Entwürfe')
    expect(entryMention(undefined, 'Meine Notizen')).toBe('@"Meine Notizen"')
  })

  it('übergibt Verweise innerhalb der Umgebung', () => {
    expect(entryMention('inside', 'kurz')).toBe('@kurz')
  })

  // claude läse ein Ziel, dem die App selbst nicht folgt.
  it.each(['outside', 'broken'] as const)('verweigert Verweise mit Ziel %s', (link) => {
    expect(entryMention(link, 'x')).toBeUndefined()
  })

  it('verweigert einen Namen, den claude nicht richtig läse', () => {
    expect(entryMention(undefined, 'a\nb')).toBeUndefined()
    expect(entryMention(undefined, 'C# Notizen')).toBeUndefined()
  })
})

describe('sessionFiles (Neue Session mit Datei…, session-templates/10)', () => {
  const file = (path: string, link?: MentionedEntry['link']): MentionedEntry => ({
    path,
    kind: 'file',
    ...(link ? { link } : {})
  })
  const folder = (path: string): MentionedEntry => ({ path, kind: 'folder' })
  const mentions = (clicked: MentionedEntry, selection: MentionedEntry[]): string[] =>
    sessionFiles(clicked, selection).map(({ mention }) => mention)

  it('nimmt ohne Auswahl nur die angeklickte Datei', () => {
    expect(sessionFiles(file('a b.md'), [])).toEqual([{ path: 'a b.md', mention: '@"a b.md"' }])
  })

  it('nimmt alle markierten Dateien in der Reihenfolge der Auswahl, wenn die angeklickte dazugehört', () => {
    const selection = [file('a.md'), folder('docs'), file('docs/b.md'), file('c.md')]
    expect(mentions(file('docs/b.md'), selection)).toEqual(['@a.md', '@docs/b.md', '@c.md'])
  })

  it('nimmt nur die angeklickte, wenn sie nicht zur Auswahl gehört', () => {
    expect(mentions(file('x.md'), [file('a.md'), file('b.md')])).toEqual(['@x.md'])
  })

  it('lässt Ordner und Einträge weg, die sich nicht erwähnen lassen', () => {
    const selection = [
      file('a.md'),
      file('C# Notizen.md'),
      file('weg', 'outside'),
      file('kaputt', 'broken'),
      folder('src'),
      file('b.md')
    ]
    expect(mentions(file('a.md'), selection)).toEqual(['@a.md', '@b.md'])
    // Auch die angeklickte selbst, solange andere bleiben.
    expect(mentions(file('C# Notizen.md'), selection)).toEqual(['@a.md', '@b.md'])
  })

  it('hat nichts auf einem Ordner oder wenn nichts bleibt', () => {
    expect(sessionFiles(folder('src'), [folder('src'), file('a.md')])).toEqual([])
    expect(sessionFiles(file('C# Notizen.md'), [])).toEqual([])
    expect(sessionFiles(file('weg', 'outside'), [file('weg', 'outside'), folder('src')])).toEqual([])
  })
})
