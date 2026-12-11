import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import {
  cleanTitle,
  MAX_TITLE,
  numberTitles,
  seedNumbers,
  shellTitleText,
  startFolderLabel,
  startInOf,
  titleKey,
  titlePerFrame,
  type TitleNumber
} from '@src/renderer/src/terminal/shell-title'

const texts = (language: typeof de) => language.environment.shell

describe('Titel aus der Sequenz (terminal/47)', () => {
  it('übernimmt einen gesetzten Titel, ohne Leerraum am Rand und ohne Steuerzeichen', () => {
    expect(cleanTitle('npm run dev')).toBe('npm run dev')
    expect(cleanTitle('  vim\u0007 README.md \u001b')).toBe('vim README.md')
  })

  it('ein leerer Titel gilt als leer', () => {
    expect(cleanTitle('')).toBeUndefined()
    expect(cleanTitle('   ')).toBeUndefined()
    expect(cleanTitle('\u0007')).toBeUndefined()
  })

  it('der Pfad einer .exe gilt als leer, wie ConPTY ihn beim Start setzt (Windows)', () => {
    expect(cleanTitle('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')).toBeUndefined()
    expect(cleanTitle('C:\\WINDOWS\\SYSTEM32\\cmd.exe')).toBeUndefined()
    expect(cleanTitle('C:\\Program Files\\PowerShell\\7\\pwsh.EXE')).toBeUndefined()
    expect(cleanTitle('"C:\\Program Files\\nodejs\\node.exe"')).toBeUndefined()
    expect(cleanTitle('\\\\server\\share\\tool.exe')).toBeUndefined()
  })

  it('was nur so ähnlich aussieht, bleibt ein Titel', () => {
    expect(cleanTitle('pwsh.exe')).toBe('pwsh.exe')
    expect(cleanTitle('Administrator: C:\\Windows\\System32\\cmd.exe')).toBe(
      'Administrator: C:\\Windows\\System32\\cmd.exe'
    )
    expect(cleanTitle('C:\\Projekte\\minimap')).toBe('C:\\Projekte\\minimap')
    expect(cleanTitle('luis@rechner: ~/minimap')).toBe('luis@rechner: ~/minimap')
  })

  it('kürzt sehr lange Titel', () => {
    const long = cleanTitle('x'.repeat(5_000))!
    expect([...long]).toHaveLength(MAX_TITLE)
    expect(long.endsWith('…')).toBe(true)
  })
})

describe('Wahl des Titels', () => {
  it('ohne Sequenz „Terminal · <Ordnername>“, auf Deutsch und Englisch; in der Wurzel der Name der Umgebung', () => {
    expect(shellTitleText({}, 'Minimap', 1, texts(de))).toBe('Terminal · Minimap')
    expect(shellTitleText({ folder: '/home/luis/minimap' }, undefined, 1, texts(en))).toBe('Terminal · minimap')
  })

  it('„Terminal hier öffnen“: der Ordnername schon vor der Antwort des Hauptprozesses', () => {
    expect(shellTitleText({ startIn: 'src/main' }, 'Minimap', 1, texts(de))).toBe('Terminal · main')
  })

  it('der gesetzte Titel ersetzt ihn; ab 2 mit Nummer', () => {
    expect(shellTitleText({ title: 'npm run dev', startIn: 'src' }, 'Minimap', 1, texts(de))).toBe('npm run dev')
    expect(shellTitleText({ startIn: 'src' }, 'Minimap', 2, texts(de))).toBe('Terminal · src (2)')
  })

  it('zählt nach gesetztem Titel oder gezeigtem Ordnernamen', () => {
    expect(titleKey({}, 'Minimap')).toBe('folder:Minimap')
    expect(titleKey({ startIn: 'src', folder: 'C:\\x\\src' }, 'Minimap')).toBe('folder:src')
    // Gleicher Name, gleicher Titel: `src` und `src/renderer/src` heißen beide „Terminal · src“.
    expect(titleKey({ startIn: 'src/renderer/src' }, 'Minimap')).toBe('folder:src')
    expect(titleKey({ title: 'npm run dev', startIn: 'src' }, 'Minimap')).toBe('title:npm run dev')
  })

  it('der Startordner relativ zur Umgebung', () => {
    expect(startFolderLabel('Minimap', undefined)).toBe('Minimap')
    expect(startFolderLabel('Minimap', 'src/main')).toBe('Minimap/src/main')
    expect(startFolderLabel('Minimap', 'src\\main\\')).toBe('Minimap/src/main')
  })
})

describe('Gleiche Titel bekommen eine Nummer (Entscheidung 19)', () => {
  const step = (previous: Map<string, TitleNumber>, shells: [string, string][]) =>
    numberTitles(
      previous,
      shells.map(([id, key]) => ({ id, key }))
    )
  const numbers = (map: Map<string, TitleNumber>) =>
    Object.fromEntries([...map].map(([id, { number }]) => [id, number]))

  it('die erste hat keine, jede weitere die nächste', () => {
    const now = step(new Map(), [
      ['1', 'a'],
      ['2', 'a'],
      ['3', 'b'],
      ['4', 'a']
    ])
    expect(numbers(now)).toEqual({ 1: 1, 2: 2, 3: 1, 4: 3 })
  })

  it('schließt eine, rücken die anderen nicht nach; eine neue nimmt die kleinste freie', () => {
    let now = step(new Map(), [
      ['1', 'a'],
      ['2', 'a'],
      ['3', 'a']
    ])
    now = step(now, [
      ['2', 'a'],
      ['3', 'a']
    ])
    expect(numbers(now)).toEqual({ 2: 2, 3: 3 })
    now = step(now, [
      ['2', 'a'],
      ['3', 'a'],
      ['4', 'a']
    ])
    expect(numbers(now)).toEqual({ 2: 2, 3: 3, 4: 1 })
    now = step(now, [
      ['2', 'a'],
      ['3', 'a'],
      ['4', 'a'],
      ['5', 'a']
    ])
    expect(numbers(now)).toEqual({ 2: 2, 3: 3, 4: 1, 5: 4 })
  })

  it('wechselt eine Shell den Titel, gibt sie ihre Nummer frei und nimmt im neuen die kleinste freie', () => {
    let now = step(new Map(), [
      ['1', 'a'],
      ['2', 'a']
    ])
    now = step(now, [
      ['1', 'b'],
      ['2', 'a']
    ])
    expect(numbers(now)).toEqual({ 1: 1, 2: 2 })
    now = step(now, [
      ['1', 'b'],
      ['2', 'a'],
      ['3', 'a']
    ])
    expect(numbers(now)).toEqual({ 1: 1, 2: 2, 3: 1 })
    // Zurück zum alten Titel: Die 1 ist inzwischen vergeben.
    now = step(now, [
      ['1', 'a'],
      ['2', 'a'],
      ['3', 'a']
    ])
    expect(numbers(now)).toEqual({ 1: 3, 2: 2, 3: 1 })
  })
})

describe('Nummern nach dem Neuladen (Entscheidung 19)', () => {
  it('jede Shell bekommt ihre alte Nummer für ihren Schlüssel von jetzt; `numberTitles` behält sie', () => {
    const seeded = seedNumbers(new Map(), [
      { id: '2', key: 'a', number: 2 },
      { id: '3', key: 'a', number: 3 }
    ])
    const next = numberTitles(seeded, [
      { id: '2', key: 'a' },
      { id: '3', key: 'a' },
      { id: '4', key: 'a' }
    ])
    expect(Object.fromEntries([...next].map(([id, { number }]) => [id, number]))).toEqual({ 2: 2, 3: 3, 4: 1 })
  })

  it('keine zweimal: Eine vergebene Nummer desselben Schlüssels und eine Shell mit Nummer bleiben, wie sie sind', () => {
    const previous = new Map<string, TitleNumber>([
      ['neu', { key: 'a', number: 2 }],
      ['3', { key: 'b', number: 1 }]
    ])
    expect(
      seedNumbers(previous, [
        { id: '2', key: 'a', number: 2 },
        { id: '3', key: 'b', number: 4 },
        { id: '5', key: 'b', number: 2 }
      ])
    ).toEqual(
      new Map([
        ['neu', { key: 'a', number: 2 }],
        ['3', { key: 'b', number: 1 }],
        ['5', { key: 'b', number: 2 }]
      ])
    )
  })
})

describe('Startordner aus dem vollen Pfad (nach dem Neuladen, terminal/48)', () => {
  it('nennt den Ordner relativ zur Umgebung, ohne die Wurzel und ohne Ordner außerhalb', () => {
    expect(startInOf('D:\\nordlicht\\src\\app', 'D:\\nordlicht')).toBe('src/app')
    expect(startInOf('/u/minimap/src', '/u/minimap/')).toBe('src')
    expect(startInOf('D:\\nordlicht', 'D:\\nordlicht')).toBeUndefined()
    expect(startInOf('D:\\nordlicht-alt\\src', 'D:\\nordlicht')).toBeUndefined()
    expect(startInOf(undefined, 'D:\\nordlicht')).toBeUndefined()
    expect(startInOf('D:\\nordlicht\\src', undefined)).toBeUndefined()
  })
})

describe('Höchstens ein Wechsel je Bild', () => {
  it('übernimmt je Bild nur den letzten Titel', () => {
    const frames: (() => void)[] = []
    const applied: string[] = []
    const titles = titlePerFrame(
      (title) => applied.push(title),
      (run) => frames.push(run)
    )
    titles.push('a')
    titles.push('b')
    titles.push('c')
    expect(frames).toHaveLength(1)
    frames.shift()!()
    expect(applied).toEqual(['c'])
    titles.push('d')
    frames.shift()!()
    expect(applied).toEqual(['c', 'd'])
  })

  it('nach dem Abbau nichts mehr', () => {
    const frames: (() => void)[] = []
    const applied: string[] = []
    const titles = titlePerFrame(
      (title) => applied.push(title),
      (run) => frames.push(run)
    )
    titles.push('a')
    titles.dispose()
    frames.forEach((run) => run())
    titles.push('b')
    expect(applied).toEqual([])
  })
})
