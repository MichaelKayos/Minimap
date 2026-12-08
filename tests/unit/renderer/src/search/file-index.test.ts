import { describe, expect, it } from 'vitest'
import { FileIndex, SHOWN_FILE_HITS } from '../../../../../src/renderer/src/search/file-index'

function search(files: string[], input: string): string[] {
  const index = new FileIndex()
  index.add(files)
  index.setQuery(input)
  return index.result().hits.map(({ path }) => path)
}

describe('FileIndex', () => {
  it('findet Zeichen in dieser Reihenfolge, ohne auf Groß und Klein zu achten', () => {
    expect(search(['src/FileExplorer.vue', 'src/main.ts'], 'flexp')).toEqual([
      'src/FileExplorer.vue'
    ])
    expect(search(['src/main.ts'], 'niam')).toEqual([])
  })

  it('stellt Treffer aus .git und node_modules hinter alle anderen, auch ohne Eingabe', () => {
    const files = ['node_modules/pkg/index.ts', '.git/hooks/index.ts', 'src/tief/weiter/unten/index.ts', 'a/node_modules_x/index.ts']
    expect(search(files, 'index.ts')).toEqual([
      'a/node_modules_x/index.ts',
      'src/tief/weiter/unten/index.ts',
      // Unter sich wie sonst auch: der kürzere Pfad zuerst.
      '.git/hooks/index.ts',
      'node_modules/pkg/index.ts'
    ])
    expect(search(['node_modules/a.ts', 'b.ts', 'x/.git/c'], '')).toEqual(['b.ts', 'node_modules/a.ts', 'x/.git/c'])
    // Unter Windows mit „\\“ getrennt.
    expect(search(['node_modules\\a.ts', 'b\\a.ts'], 'a.ts')).toEqual(['b\\a.ts', 'node_modules\\a.ts'])
  })

  it('stellt Treffer im Namen vor Treffer quer durch den Pfad', () => {
    expect(search(['main/andere.ts', 'src/main.ts'], 'main')).toEqual([
      'src/main.ts',
      'main/andere.ts'
    ])
  })

  it('stellt den genauen Namen und das Stück am Stück nach vorn', () => {
    expect(search(['a/index.test.ts', 'b/tief/index.ts'], 'index.ts')).toEqual([
      'b/tief/index.ts',
      'a/index.test.ts'
    ])
  })

  it('wertet Wortanfänge in CamelCase wie VS Code', () => {
    expect(search(['verweise.md', 'src/FilePreview.vue'], 'fpv')).toEqual(['src/FilePreview.vue'])
    expect(search(['xfxpx.ts', 'src/FilePreview.ts'], 'fp')[0]).toBe('src/FilePreview.ts')
  })

  it('wertet einen späteren Wortanfang, auch wenn das Zeichen früher schon vorkommt', () => {
    // Das erste „v“ steht mitten in „Preview“, gemeint ist „…View“.
    expect(search(['prxvxx.ts', 'preview-view.ts'], 'pvv')[0]).toBe('preview-view.ts')
  })

  it('nimmt durch Leerzeichen getrennte Teile in beliebiger Reihenfolge', () => {
    const files = ['src/main/index.ts', 'src/preload/index.ts']
    expect(search(files, 'index main')).toEqual(['src/main/index.ts'])
  })

  it('findet zerlegt gespeicherte Umlaute und gibt den Pfad unverändert zurück', () => {
    const stored = 'Entwürfe/Über.md'.normalize('NFD')
    expect(search([stored], 'über')).toEqual([stored])
  })

  it('zeigt den Ordner nur bei gleichen Namen', () => {
    const index = new FileIndex()
    index.add(['index.ts', 'src/main/index.ts', 'src/main/menu.ts'])
    index.setQuery('')
    expect(index.result().hits).toEqual([
      { path: 'index.ts', name: 'index.ts', folder: '' },
      { path: 'src/main/index.ts', name: 'index.ts', folder: 'src/main' },
      { path: 'src/main/menu.ts', name: 'menu.ts' }
    ])
  })

  it('zeigt den Ordner auch, wenn der zweite gleiche Name kein Treffer ist', () => {
    const index = new FileIndex()
    index.add(['alpha/notiz.md', 'beta/notiz.md'])
    index.setQuery('alpha')
    expect(index.result().hits).toEqual([
      { path: 'alpha/notiz.md', name: 'notiz.md', folder: 'alpha' }
    ])
  })

  it('nimmt später eintreffende Dateien in die laufende Suche auf', () => {
    const index = new FileIndex()
    index.add(['a/tief/ziel.txt'])
    index.setQuery('ziel')
    index.add(['anderes.txt', 'ziel'])
    expect(index.result().hits.map(({ path }) => path)).toEqual(['ziel', 'a/tief/ziel.txt'])
  })

  it('zeigt höchstens die besten Treffer und sagt, dass es mehr sind', () => {
    const files = Array.from({ length: SHOWN_FILE_HITS + 5 }, (_, n) => `lang/ordner/x-${n}.txt`)
    const index = new FileIndex()
    index.add(files)
    index.setQuery('x')
    index.add(['x'])
    const { hits, more } = index.result()
    expect(hits).toHaveLength(SHOWN_FILE_HITS)
    expect(hits[0]!.path).toBe('x')
    expect(more).toBe(true)
    index.setQuery('x-1.txt')
    expect(index.result().hits[0]!.path).toBe('lang/ordner/x-1.txt')
    expect(index.result().more).toBe(false)
  })
})
