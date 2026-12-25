/**
 * Der Adapter mit dem echten ripgrep aus `@vscode/ripgrep` in einem frischen
 * Ordner (suche/06): was er findet, was er auslässt, wie er endet.
 */
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { TextLineMatch } from '@src/shared/text-search'
import type { TextSearchRun } from '@src/main/ports/text-search'
import { unpackedPath } from '@src/main/adapters/ripgrep/process'
import { ripgrepTextSearch, runRipgrep } from '@src/main/adapters/ripgrep/text-search'

let root: string

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ripgrep-')))
})

afterEach(async () => {
  // Nach einem Abbruch endet ripgrep erst kurz nach dem Ende der Suche; bis dahin hält Windows den Ordner.
  await rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 })
})

async function file(path: string, text: string): Promise<void> {
  await mkdir(join(root, path, '..'), { recursive: true })
  await writeFile(join(root, path), text)
}

const runOf = (query: string, signal = new AbortController().signal): TextSearchRun => ({
  root,
  query,
  signal,
  perFile: 20,
  lineLength: 300
})

async function searchAll(query: string): Promise<{ matches: TextLineMatch[]; end: unknown }> {
  const matches: TextLineMatch[] = []
  const end = await ripgrepTextSearch.search(runOf(query), (found) => matches.push(...found))
  return { matches, end }
}

describe('Textsuche mit ripgrep (suche/06)', () => {
  it('findet in .scratch, beachtet .gitignore, lässt .git, node_modules und die Chats der Inbox aus, Groß/klein egal', async () => {
    await file('.gitignore', 'gebaut/\n')
    await file('.scratch/suche/issues/06-text.md', '# Ticket\nDie Suche läuft\n')
    await file('src/Ä.ts', 'const ä = "SUCHE"\n')
    await file('gebaut/a.js', 'suche\n')
    await file('node_modules/paket/index.js', 'suche\n')
    await file('.git/config', 'suche\n')
    await file('.minimap/chats/chat/nachricht.md', 'suche\n')
    const { matches, end } = await searchAll('suche')
    expect(end).toEqual({ complete: true })
    expect(matches.map(({ path, line, column }) => `${path}:${line}:${column}`).toSorted()).toEqual([
      '.scratch/suche/issues/06-text.md:2:5',
      'src/Ä.ts:1:12'
    ])
    const scratch = matches.find(({ path }) => path.startsWith('.scratch'))!
    expect(scratch.text.slice(scratch.ranges[0]!.start, scratch.ranges[0]!.end)).toBe('Suche')
  })

  it('findet .scratch auch, wenn .gitignore es ausschließt, je Datei einmal (Q23)', async () => {
    await file('.gitignore', '.scratch/\ngebaut/\n')
    await file('.scratch/suche/issues/06-text.md', 'Suche im Ticket\n')
    await file('a.ts', 'suche\n')
    await file('gebaut/b.js', 'suche\n')
    const { matches, end } = await searchAll('suche')
    expect(end).toEqual({ complete: true })
    expect(matches.map(({ path }) => path).toSorted()).toEqual(['.scratch/suche/issues/06-text.md', 'a.ts'])
  })

  it('durchsucht .scratch unabhängig von .gitignore und .ignore, den übrigen Ordner mit ihnen; Tickets zuerst', async () => {
    await file('.gitignore', '*.md\ndocs/**\n')
    await file('.ignore', 'issues/\n')
    await file('.scratch/x/issues/01.md', 'Suche im Ticket\n')
    await file('.scratch/x/.versteckt.md', 'suche\n')
    await file('.scratch/node_modules/paket/a.md', 'suche\n')
    await file('.scratch/.git/config', 'suche\n')
    await file('docs/a.md', 'suche\n')
    await file('README.md', 'suche\n')
    await file('src/b.ts', 'suche\n')
    const { matches, end } = await searchAll('suche')
    expect(end).toEqual({ complete: true })
    const paths = matches.map(({ path }) => path)
    expect(paths.toSorted()).toEqual(['.scratch/x/.versteckt.md', '.scratch/x/issues/01.md', 'src/b.ts'])
    expect(paths.at(-1)).toBe('src/b.ts')
  })

  it('sucht mit `scope` nur darunter, auch in node_modules und in einem ignorierten Ordner (ollama-integration/05)', async () => {
    await file('.gitignore', 'gebaut/\n*.md\n')
    await file('node_modules/paket/index.js', 'suche\n')
    await file('node_modules/paket/node_modules/tief/a.js', 'suche\n')
    await file('gebaut/a.js', 'suche\n')
    await file('.scratch/x/01.md', 'suche\n')
    await file('src/b.ts', 'suche\n')
    const scoped = async (scope: string) => {
      const matches: TextLineMatch[] = []
      const end = await ripgrepTextSearch.search({ ...runOf('suche'), scope }, (found) => matches.push(...found))
      expect(end).toEqual({ complete: true })
      return matches.map(({ path }) => path).toSorted()
    }
    // Nur der genannte Ordner ist ausgenommen; ein node_modules darin bleibt draußen.
    expect(await scoped('node_modules/paket')).toEqual(['node_modules/paket/index.js'])
    expect(await scoped('node_modules')).toEqual(['node_modules/paket/index.js'])
    expect(await scoped('gebaut')).toEqual(['gebaut/a.js'])
    expect(await scoped('.scratch/x')).toEqual(['.scratch/x/01.md'])
    expect(await scoped('src')).toEqual(['src/b.ts'])
  })

  it('hält die Grenze je Datei in .scratch und im übrigen Ordner', async () => {
    await file('.gitignore', '*.md\n')
    await file('.scratch/a.md', 'suche\nsuche\nsuche\n')
    await file('b.ts', 'suche\nsuche\nsuche\n')
    const matches: TextLineMatch[] = []
    await ripgrepTextSearch.search({ ...runOf('suche'), perFile: 2 }, (found) => matches.push(...found))
    expect(matches.map(({ path, line }) => `${path}:${line}`)).toEqual([
      '.scratch/a.md:1',
      '.scratch/a.md:2',
      'b.ts:1',
      'b.ts:2'
    ])
  })

  it('hält die Gesamtgrenze über beide Läufe: Abbruch im zweiten Lauf, danach nichts mehr', async () => {
    await file('.scratch/a.md', 'suche\n')
    await file('.scratch/b.md', 'suche\n')
    for (const name of ['c', 'd', 'e']) await file(`src/${name}.ts`, 'suche\n')
    const controller = new AbortController()
    const found: TextLineMatch[] = []
    const end = await ripgrepTextSearch.search(runOf('suche', controller.signal), (matches) => {
      found.push(...matches)
      if (found.length >= 3) controller.abort()
    })
    expect(end).toEqual({ complete: false })
    expect(found).toHaveLength(3)
    expect(
      found
        .slice(0, 2)
        .map(({ path }) => path)
        .toSorted()
    ).toEqual(['.scratch/a.md', '.scratch/b.md'])
    expect(found[2]!.path).toMatch(/^src\//)
  })

  it('schließt nur .scratch im Wurzelordner aus dem zweiten Lauf aus, ein tieferes .scratch beachtet .gitignore', async () => {
    await file('.gitignore', '*.md\n')
    await file('pakete/a/.scratch/t.txt', 'suche\n')
    await file('pakete/a/.scratch/t.md', 'suche\n')
    expect((await searchAll('suche')).matches.map(({ path }) => path)).toEqual(['pakete/a/.scratch/t.txt'])
  })

  it('bricht beim ersten Treffer in .scratch ab: der übrige Ordner läuft nicht mehr, das Ende ist unvollständig', async () => {
    await file('.scratch/a.md', 'suche\n')
    await file('b.ts', 'suche\n')
    const controller = new AbortController()
    const found: TextLineMatch[] = []
    const end = await ripgrepTextSearch.search(runOf('suche', controller.signal), (matches) => {
      found.push(...matches)
      controller.abort()
    })
    expect(end).toEqual({ complete: false })
    expect(found.map(({ path }) => path)).toEqual(['.scratch/a.md'])
  })

  it('nennt .scratch ohne Regel in .gitignore nicht doppelt und braucht den Ordner nicht', async () => {
    await file('.scratch/a.md', 'suche\n')
    await file('b.ts', 'suche\n')
    expect((await searchAll('suche')).matches.map(({ path }) => path).toSorted()).toEqual(['.scratch/a.md', 'b.ts'])
    await rm(join(root, '.scratch'), { recursive: true })
    expect(await searchAll('suche')).toEqual({
      matches: [expect.objectContaining({ path: 'b.ts' })],
      end: { complete: true }
    })
  })

  it('sucht eine Eingabe mit Bindestrich vorn und Zeichen aus regulären Ausdrücken wörtlich', async () => {
    await file('a.txt', 'npm run check -- --fast\nfoo.*bar\nfooXbar\n')
    expect((await searchAll('-- --fast')).matches.map(({ line }) => line)).toEqual([1])
    expect((await searchAll('foo.*bar')).matches.map(({ line }) => line)).toEqual([2])
  })

  it('meldet ohne Treffer ein vollständiges Ende', async () => {
    await file('a.txt', 'nichts\n')
    expect(await searchAll('fehlt')).toEqual({ matches: [], end: { complete: true } })
  })

  it('bricht ab: danach kommt nichts mehr, das Ende ist unvollständig', async () => {
    await file('a.txt', 'suche\n')
    const controller = new AbortController()
    const found: TextLineMatch[] = []
    const running = ripgrepTextSearch.search(runOf('suche', controller.signal), (matches) => found.push(...matches))
    controller.abort()
    expect(await running).toEqual({ complete: false })
    expect(found).toEqual([])
  })

  it('ohne lauffähiges Programm: rg-missing', async () => {
    const end = await runRipgrep(join(root, 'gibt-es-nicht', 'rg'), runOf('suche'), () => undefined)
    expect(end).toEqual({ reason: 'rg-missing' })
  })

  it('ohne den Ordner der Umgebung: failed, nicht rg-missing', async () => {
    const run = { ...runOf('suche'), root: join(root, 'gibt-es-nicht') }
    expect(await ripgrepTextSearch.search(run, () => undefined)).toEqual({ reason: 'failed' })
  })

  it('nimmt im Paket das Programm außerhalb des asar-Archivs', () => {
    const packed = ['C:', 'Minimap', 'resources', 'app.asar', 'node_modules', 'rg.exe'].join(sep)
    expect(unpackedPath(packed)).toBe(
      ['C:', 'Minimap', 'resources', 'app.asar.unpacked', 'node_modules', 'rg.exe'].join(sep)
    )
    const plain = ['repo', 'node_modules', 'rg'].join(sep)
    expect(unpackedPath(plain)).toBe(plain)
  })
})
