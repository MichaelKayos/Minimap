import { describe, expect, it, vi } from 'vitest'
import type { FileHit } from '@src/renderer/src/search/file-index'
import { fileSource } from '@src/renderer/src/search/sources/files'

const hit = (path: string): FileHit => ({ path, name: path.split('/').at(-1)! })
const signal = new AbortController().signal

function source(hits: FileHit[]) {
  const find = vi.fn(async () => hits)
  const open = vi.fn()
  return { find, open, files: fileSource({ find, open }) }
}

describe('Quelle „Dateien“ über den Index der Dateinamen (suche/04)', () => {
  it('fragt den Index mit der Eingabe und behält seine Rangfolge', async () => {
    const { find, files } = source([hit('src/app.ts'), hit('node_modules/x/app.ts')])
    const hits = await files.search('app', signal)
    expect(find).toHaveBeenCalledWith('app', signal)
    expect(hits.map(({ id }) => id)).toEqual(['src/app.ts', 'node_modules/x/app.ts'])
  })

  it('zeigt den Namen mit Hervorhebung, das Symbol der Datei und den Ordner als Kontext', async () => {
    const { files } = source([hit('src/renderer/app.ts')])
    const [first] = await files.search('app', signal)
    expect(first).toMatchObject({
      source: 'files',
      icon: 'file',
      glyph: { file: 'app.ts' },
      context: 'src/renderer',
      beside: true
    })
    expect(first!.parts).toEqual([
      { text: 'app', match: true },
      { text: '.ts', match: false }
    ])
  })

  it('eine Datei im Ordner der Umgebung hat keinen Kontext', async () => {
    const { files } = source([hit('README.md')])
    const [first] = await files.search('', signal)
    expect(first!.context).toBeUndefined()
    expect(first!.parts).toEqual([{ text: 'README.md', match: false }])
  })

  it('öffnet den Pfad hier oder daneben', async () => {
    const { files, open } = source([hit('docs/plan.md')])
    const [first] = await files.search('plan', signal)
    files.open(first!, 'here')
    files.open(first!, 'beside')
    expect(open.mock.calls).toEqual([
      ['docs/plan.md', 'here'],
      ['docs/plan.md', 'beside']
    ])
  })
})
