import { describe, expect, it } from 'vitest'
import { entryMention, fileMention } from './mention'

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
  it.each(['sag "hallo".txt', '"zitat".txt', 'zoll"', 'Plan (agent)'])(
    'verweigert %j',
    (path) => {
      expect(fileMention(path)).toBeUndefined()
    }
  )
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
