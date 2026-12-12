import { describe, expect, it, vi } from 'vitest'
import type { ILink } from '@xterm/xterm'
import type { EntryPath } from '@src/shared/brands'
import {
  fileLinkProvider,
  joinedLine,
  openFileUri,
  type BufferReader,
  type FileLinkSetup
} from '@src/renderer/src/terminal/file-links'
import type { PathContext } from '@src/shared/terminal/file-paths'

/** Breite Zeichen (hier nur CJK) belegen zwei Zellen. */
const isWide = (char: string): boolean => /[一-鿿]/.test(char)

/** Ein Puffer aus Zeilen; `wrapped`: xterm.js hat die Zeile wegen der Breite umgebrochen. */
function bufferOf(...rows: (string | { text: string; wrapped: true })[]): BufferReader {
  const lines = rows.map((row) => {
    const { text, wrapped } = typeof row === 'string' ? { text: row, wrapped: false } : row
    const cells: { chars: string; width: number }[] = []
    for (const char of text) {
      if (isWide(char)) cells.push({ chars: char, width: 2 }, { chars: '', width: 0 })
      else cells.push({ chars: char, width: 1 })
    }
    return {
      isWrapped: wrapped,
      length: cells.length,
      getCell: (x: number) => {
        const cell = cells[x]
        return cell && { getChars: () => cell.chars, getWidth: () => cell.width }
      }
    }
  })
  return { getLine: (y) => lines[y] }
}

const context: PathContext = { root: '/app', cwd: '/app/web', platform: 'posix' }

/**
 * Die Links mit Dateien im Speicher: `files` sind die vorhandenen Einträge.
 * Wie unter Windows findet die Anfrage sie auch in anderer Schreibung und
 * antwortet mit der Schreibung der Platte.
 */
function setupWith(buffer: BufferReader, files: string[], overrides: Partial<FileLinkSetup> = {}) {
  const present = new Set(files)
  const onDisk = (entry: EntryPath): EntryPath | null =>
    ([...present].find((file) => file.toLowerCase() === entry.toLowerCase()) as EntryPath | undefined) ?? null
  const existing = vi.fn(async (entries: EntryPath[]) => entries.map(onDisk))
  const open = vi.fn()
  const setup: FileLinkSetup = { buffer: () => buffer, context: () => context, existing, open, ...overrides }
  return { setup, existing, open, present }
}

function linksOf(setup: FileLinkSetup, y: number): Promise<ILink[] | undefined> {
  return new Promise((done) => fileLinkProvider(setup).provideLinks(y, done))
}

const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

describe('joinedLine', () => {
  it('fügt die Teile einer umgebrochenen Zeile zusammen, von jedem Teil aus', () => {
    const buffer = bufferOf('davor', 'src/ver', { text: 'zeichnis/a.ts', wrapped: true }, 'danach')
    expect(joinedLine(buffer, 2).text).toBe('src/verzeichnis/a.ts')
    expect(joinedLine(buffer, 3).text).toBe('src/verzeichnis/a.ts')
    expect(joinedLine(buffer, 4).text).toBe('danach')
  })

  it('zählt breite Zeichen als zwei Zellen', () => {
    const line = joinedLine(bufferOf('漢字 a.md'), 1)
    expect(line.text).toBe('漢字 a.md')
    expect(line.cells[3]).toEqual({ x: 6, y: 1, width: 1 })
  })
})

describe('fileLinkProvider', () => {
  it('macht nur aus vorhandenen Dateien Links, mit einer Anfrage für die ganze Zeile', async () => {
    const { setup, existing } = setupWith(bufferOf('Update(src/a.ts) und src/weg.ts und src'), ['src/a.ts', 'src'])
    const links = await linksOf(setup, 1)
    expect(links?.map(({ text, range }) => ({ text, range }))).toEqual([
      { text: 'src/a.ts', range: { start: { x: 8, y: 1 }, end: { x: 15, y: 1 } } }
    ])
    expect(links?.[0]?.decorations).toEqual({ underline: true, pointerCursor: true })
    expect(existing).toHaveBeenCalledExactlyOnceWith(['web/src/a.ts', 'src/a.ts', 'web/src/weg.ts', 'src/weg.ts'])
  })

  it('nimmt die Datei im Arbeitsordner vor der in der Wurzel', async () => {
    const { setup, open } = setupWith(bufferOf('src/a.ts:4:2'), ['web/src/a.ts', 'src/a.ts'])
    const [link] = (await linksOf(setup, 1)) ?? []
    expect(link?.text).toBe('src/a.ts:4:2')
    link?.activate(new MouseEvent('click'), link.text)
    await settle()
    expect(open).toHaveBeenCalledExactlyOnceWith('web/src/a.ts', { line: 4, column: 2 })
  })

  it('erkennt einen Pfad, den xterm.js umgebrochen hat, auf beiden Zeilen', async () => {
    const buffer = bufferOf('siehe src/ver', { text: 'zeichnis/a.ts.', wrapped: true })
    const { setup } = setupWith(buffer, ['src/verzeichnis/a.ts'])
    for (const y of [1, 2]) {
      const links = await linksOf(setup, y)
      expect(links?.map(({ text, range }) => ({ text, range }))).toEqual([
        { text: 'src/verzeichnis/a.ts', range: { start: { x: 7, y: 1 }, end: { x: 13, y: 2 } } }
      ])
    }
  })

  it('bindet einen umgebrochenen Link mit Zeile und Spalte an die geprüfte Fassung im Worktree', async () => {
    const currentCwd = { ...context, cwd: '/app/.claude/worktrees/zwei/web' }
    const front = '.claude/worktrees/zwei/web/src/gleich.ts'
    const fallback = '.claude/worktrees/zwei/src/gleich.ts'
    const rootCopy = 'src/gleich.ts'
    const { setup, existing, open, present } = setupWith(
      bufferOf('漢字 src/glei', {
        text: 'ch.ts:19:7 fehlt.ts /app-fremd/src/gleich.ts',
        wrapped: true
      }),
      [front, fallback, rootCopy],
      { context: () => currentCwd }
    )

    const overFirst = (await linksOf(setup, 1))?.[0]
    const overSecond = (await linksOf(setup, 2)) ?? []
    expect(overSecond).toHaveLength(1)
    expect(overSecond[0]).toMatchObject({
      text: 'src/gleich.ts:19:7',
      range: { start: { x: 6, y: 1 }, end: { x: 10, y: 2 } }
    })
    expect(overFirst?.range).toEqual(overSecond[0]?.range)
    expect(existing).toHaveBeenLastCalledWith([
      front,
      fallback,
      '.claude/worktrees/zwei/web/fehlt.ts',
      '.claude/worktrees/zwei/fehlt.ts'
    ])

    overFirst?.activate(new MouseEvent('click'), overFirst.text)
    await settle()
    expect(open).toHaveBeenCalledExactlyOnceWith(front, { line: 19, column: 7 })

    // Zwischen Zeigen und Klick verschwand das Ziel. Der alte Link springt nicht zu einer anderen Fassung.
    present.delete(front)
    overSecond[0]?.activate(new MouseEvent('click'), overSecond[0].text)
    await settle()
    expect(existing).toHaveBeenLastCalledWith([front])
    expect(open).toHaveBeenCalledOnce()

    const fallbackLink = (await linksOf(setup, 2))?.[0]
    fallbackLink?.activate(new MouseEvent('click'), fallbackLink.text)
    await settle()
    expect(open).toHaveBeenLastCalledWith(fallback, { line: 19, column: 7 })

    present.delete(fallback)
    expect(await linksOf(setup, 2)).toBeUndefined()
    expect(present.has(rootCopy)).toBe(true)
  })

  it('rechnet die Spalten hinter breiten Zeichen richtig', async () => {
    const { setup } = setupWith(bufferOf('漢字 a.md'), ['a.md'])
    expect((await linksOf(setup, 1))?.[0]?.range).toEqual({ start: { x: 6, y: 1 }, end: { x: 9, y: 1 } })
  })

  it('fragt nicht, wenn die Zeile keinen Kandidaten hat oder keine Links gelten', async () => {
    const plain = setupWith(bufferOf('nichts hier, e.g. v1.2'), [])
    expect(await linksOf(plain.setup, 1)).toBeUndefined()
    expect(plain.existing).not.toHaveBeenCalled()
    const tile = setupWith(bufferOf('src/a.ts'), ['src/a.ts'], { context: () => undefined })
    expect(await linksOf(tile.setup, 1)).toBeUndefined()
    expect(tile.existing).not.toHaveBeenCalled()
  })

  it('macht keinen Link aus einem Pfad außerhalb der Umgebung', async () => {
    const { setup, existing } = setupWith(bufferOf('/etc/hosts ../../x.ts /app-2/a.ts'), [])
    expect(await linksOf(setup, 1)).toBeUndefined()
    expect(existing).not.toHaveBeenCalled()
  })

  it('zeigt keine Links, wenn die Anfrage scheitert', async () => {
    const { setup } = setupWith(bufferOf('src/a.ts'), [], { existing: () => Promise.reject(new Error('weg')) })
    expect(await linksOf(setup, 1)).toBeUndefined()
  })

  it('prüft beim Klick noch einmal: Ist die Datei weg, geschieht nichts', async () => {
    const { setup, open, present, existing } = setupWith(bufferOf('src/a.ts'), ['src/a.ts'])
    const [link] = (await linksOf(setup, 1)) ?? []
    present.clear()
    link?.activate(new MouseEvent('click'), link.text)
    await settle()
    expect(existing).toHaveBeenLastCalledWith(['src/a.ts'])
    expect(open).not.toHaveBeenCalled()
  })

  it('öffnet die Datei in der Schreibung der Platte: Src/A.ts geht ins Feld von src/a.ts', async () => {
    const { setup, open } = setupWith(bufferOf('/app/Src/A.ts:3'), ['src/a.ts'])
    const [link] = (await linksOf(setup, 1)) ?? []
    link?.activate(new MouseEvent('click'), link.text)
    await settle()
    expect(open).toHaveBeenCalledExactlyOnceWith('src/a.ts', { line: 3 })
  })

  it('öffnet nichts, wenn die Links beim Klick nicht mehr gelten', async () => {
    let operable = true
    const { setup, open } = setupWith(bufferOf('src/a.ts'), ['src/a.ts'], {
      context: () => (operable ? context : undefined)
    })
    const [link] = (await linksOf(setup, 1)) ?? []
    operable = false
    link?.activate(new MouseEvent('click'), link.text)
    await settle()
    expect(open).not.toHaveBeenCalled()
  })
})

describe('openFileUri', () => {
  it('öffnet eine Adresse file:// in der Umgebung, wenn die Datei da ist', async () => {
    const { setup, open } = setupWith(bufferOf(''), ['web/a.md'])
    await openFileUri(setup, 'file:///app/web/a.md')
    expect(open).toHaveBeenCalledExactlyOnceWith('web/a.md', undefined)
  })

  it('tut nichts außerhalb der Umgebung und ohne Datei', async () => {
    const { setup, open, existing } = setupWith(bufferOf(''), [])
    await openFileUri(setup, 'file:///etc/hosts')
    expect(existing).not.toHaveBeenCalled()
    await openFileUri(setup, 'file:///app/fehlt.md')
    expect(open).not.toHaveBeenCalled()
  })
})
