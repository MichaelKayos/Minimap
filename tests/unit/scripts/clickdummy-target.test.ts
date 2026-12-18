// Welcher Einstieg zu `npm run clickdummy -- <bereich>/<thema>` gehört (user-interface/14): reine Auswertung, ohne Vite.
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clickdummyTarget } from '../../../scripts/lib/clickdummy-target.mjs'

const root = join('/', 'repo')
/** Ein ausgedachter Baum: welche Pfade es gibt. */
const tree =
  (...paths: string[]) =>
  (path: string): boolean =>
    paths.map((entry) => join(root, entry)).includes(path)

describe('clickdummyTarget', () => {
  it('findet main.ts unter .scratch/<bereich>/prototype/<thema>/', () => {
    const exists = tree('.scratch/board/prototype/epics', '.scratch/board/prototype/epics/main.ts')

    expect(clickdummyTarget(['board/epics'], root, exists)).toEqual({
      ok: true,
      folder: join(root, '.scratch/board/prototype/epics'),
      entry: join(root, '.scratch/board/prototype/epics/main.ts')
    })
  })

  it('kennt das Beispiel der Werkbank unter scripts/clickdummy/beispiel/', () => {
    const exists = tree('scripts/clickdummy/beispiel', 'scripts/clickdummy/beispiel/main.ts')

    expect(clickdummyTarget(['beispiel'], root, exists)).toEqual({
      ok: true,
      folder: join(root, 'scripts/clickdummy/beispiel'),
      entry: join(root, 'scripts/clickdummy/beispiel/main.ts')
    })
  })

  it('meldet ein fehlendes oder unpassendes Ziel mit dem Aufruf', () => {
    const exists = tree()
    for (const argv of [[], ['board'], ['board/epics/mehr'], ['../board/epics'], ['board/..'], ['a/b', 'c/d']]) {
      const result = clickdummyTarget(argv, root, exists)
      expect([argv, result]).toEqual([
        argv,
        { ok: false, failure: 'usage', message: expect.stringContaining('npm run clickdummy -- <bereich>/<thema>') }
      ])
    }
  })

  it('meldet einen fehlenden Ordner und einen fehlenden Einstieg mit Pfad', () => {
    const folder = join('.scratch', 'board', 'prototype', 'epics')

    expect(clickdummyTarget(['board/epics'], root, tree())).toEqual({
      ok: false,
      failure: 'missing-folder',
      message: expect.stringContaining(folder)
    })
    expect(clickdummyTarget(['board/epics'], root, tree('.scratch/board/prototype/epics'))).toEqual({
      ok: false,
      failure: 'missing-entry',
      message: expect.stringContaining(join(folder, 'main.ts'))
    })
  })
})
