/**
 * Konformität des Node-Adapters zum Port `MarkdownSource`, gegen echte Ordner;
 * dazu Verweise, die nur das echte Dateisystem kennt. Die Fälle stehen in
 * `tests/markdown-source/conformance.ts`.
 */
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { nodeMarkdownSource } from '@src/main/adapters/node-files/markdown-source'
import { markdownSourceConformance } from '@tests/markdown-source/conformance'

let base: string
let count = 0

beforeAll(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-markdown-source-')))
})
afterAll(() => rm(base, { recursive: true, force: true }))

async function contentsOf(root: string): Promise<Record<string, string>> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile())
  return Object.fromEntries(
    await Promise.all(
      files.map(async (entry) => {
        const path = join(entry.parentPath, entry.name)
        return [relative(root, path), (await readFile(path)).toString('base64')] as const
      })
    )
  )
}

async function tree(files: Record<string, string | Uint8Array>): Promise<string> {
  const root = join(base, `fall-${++count}`)
  await mkdir(root)
  for (const [path, content] of Object.entries(files)) {
    const target = join(root, ...path.split('/'))
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content)
  }
  return root
}

markdownSourceConformance('node:fs', async (files) => {
  const root = await tree(files)
  return {
    source: nodeMarkdownSource,
    at: (path) => join(root, ...path.split('/')),
    contents: () => contentsOf(root)
  }
})

describe('MarkdownSource (node:fs) mit Verweisen', () => {
  it('folgt keinem Verweis; ein Verweis namens *.md steht mit Grund link in skipped', async () => {
    const root = await tree({ 'src/a.md': 'A', 'draussen/geheim.md': 'G' })
    await symlink(join(root, 'draussen'), join(root, 'src', 'link'), 'junction')
    await symlink(join(root, 'draussen'), join(root, 'src', 'ordner.md'), 'junction')
    let fileLink = true
    try {
      await symlink(join(root, 'draussen', 'geheim.md'), join(root, 'src', 'datei.md'))
    } catch {
      // Ohne Recht auf Verweise auf Dateien (Windows ohne Entwicklermodus) bleibt der Verweis auf den Ordner.
      fileLink = false
    }
    const read = await nodeMarkdownSource.readMarkdown(join(root, 'src'), {
      maxFiles: 10,
      maxFileBytes: 100,
      maxTotalBytes: 1000
    })
    expect(read).toEqual({
      files: [{ path: 'a.md', text: 'A' }],
      skipped: [...(fileLink ? [{ path: 'datei.md', reason: 'link' }] : []), { path: 'ordner.md', reason: 'link' }]
    })
  })
})

describe('MarkdownSource (node:fs) realFolder', () => {
  it('löst eine Junction auf ihr Ziel auf, auch für Ordner darunter, die es noch nicht gibt', async () => {
    const root = await tree({ 'ziel/a.md': 'A' })
    await symlink(join(root, 'ziel'), join(root, 'link'), 'junction')
    expect(await nodeMarkdownSource.realFolder(join(root, 'link'))).toBe(join(root, 'ziel'))
    expect(await nodeMarkdownSource.realFolder(join(root, 'link', 'neu', 'tiefer'))).toBe(
      join(root, 'ziel', 'neu', 'tiefer')
    )
  })

  it('ein relativer Pfad lässt sich nicht auflösen', async () => {
    expect(await nodeMarkdownSource.realFolder('relativ/ordner')).toBeUndefined()
  })
})
