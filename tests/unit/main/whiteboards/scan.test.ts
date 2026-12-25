import { describe, expect, it } from 'vitest'
import { findBoards } from '@src/main/whiteboards'
import { PARALLEL_READS } from '@src/main/environment'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/projekt')

describe('Boards eines Bereichs finden', () => {
  it('findet Canvas-Dateien an ihrem Ort und unter .minimap', async () => {
    const files = memoryFiles({
      'docs/plan.canvas': '{}',
      'docs/plan.md': '# Plan',
      '.minimap/whiteboards/retro.canvas': '{}',
      '.minimap/whiteboards/index.json': '{}',
      'Gross.CANVAS': '{}'
    })

    expect(await findBoards(files, root)).toEqual({
      paths: ['.minimap/whiteboards/retro.canvas', 'Gross.CANVAS', 'docs/plan.canvas'],
      truncated: false
    })
  })

  it('lässt node_modules und verborgene Ordner außer .minimap aus', async () => {
    const files = memoryFiles({
      'node_modules/paket/a.canvas': '{}',
      '.git/b.canvas': '{}',
      '.obsidian/c.canvas': '{}',
      'board.canvas': '{}'
    })

    expect((await findBoards(files, root)).paths).toEqual(['board.canvas'])
  })

  it('liest Ordner nebeneinander, in Gruppen, und findet dabei dasselbe', async () => {
    const files = memoryFiles(
      Object.fromEntries(Array.from({ length: 100 }, (_, at) => [`o${String(at).padStart(3, '0')}/b.canvas`, '{}']))
    )
    let running = 0
    let most = 0
    const list: typeof files.list = async (...args) => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve))
      running--
      return files.list(...args)
    }
    expect(await findBoards({ list }, root)).toEqual(await findBoards(files, root))
    expect(most).toBe(PARALLEL_READS)
  })

  it('an der Grenze bleiben die Boards, die der Reihe nach zuerst kommen, und die am Speicherort', async () => {
    const many = Object.fromEntries(Array.from({ length: 1_500 }, (_, at) => [`a/n${at}.canvas`, '{}']))
    const more = Object.fromEntries(Array.from({ length: 600 }, (_, at) => [`b/n${at}.canvas`, '{}']))
    const files = memoryFiles({ ...many, ...more, 'c/spaet.canvas': '{}', 'z/ort/neu.canvas': '{}' })
    const { paths, truncated } = await findBoards(files, root, entryPath('z/ort'))
    expect([paths.length, truncated, paths.includes(entryPath('c/spaet.canvas'))]).toEqual([2_000, true, false])
    expect(paths).toContain('z/ort/neu.canvas')
  })

  it('liefert ohne Wurzel keine Boards', async () => {
    expect(await findBoards(memoryFiles({}), root)).toEqual({ paths: [], truncated: false })
  })

  it.each(['.skizzen', '.privat/boards', 'node_modules/x', 'docs/.entwurf'])(
    'durchsucht den Speicherort „%s“, aber nicht, was daneben verborgen liegt',
    async (location) => {
      const files = memoryFiles({
        [`${location}/neu.canvas`]: '{}',
        [`${location}/tiefer/alt.canvas`]: '{}',
        '.privat/daneben.canvas': '{}',
        '.git/b.canvas': '{}',
        'node_modules/paket/a.canvas': '{}',
        'plan.canvas': '{}'
      })
      expect((await findBoards(files, root, entryPath(location))).paths).toEqual(
        [`${location}/neu.canvas`, `${location}/tiefer/alt.canvas`, 'plan.canvas'].sort()
      )
    }
  )

  it('nennt jedes Board einmal, auch wenn der Speicherort anders geschrieben ist', async () => {
    const files = memoryFiles({ 'Docs/Skizzen/a.canvas': '{}', '.minimap/whiteboards/b.canvas': '{}' })
    for (const location of ['docs/skizzen', 'Docs', '.Minimap/Whiteboards'])
      expect((await findBoards(files, root, entryPath(location))).paths).toEqual([
        '.minimap/whiteboards/b.canvas',
        'Docs/Skizzen/a.canvas'
      ])
  })
})
