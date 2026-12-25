import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { WhiteboardContent, WhiteboardView } from '@src/shared/whiteboard/view'
import { contentsOf } from '@src/renderer/src/frame/view-history'
import { board, entry, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

const file = (path: string): WhiteboardContent => ({ kind: 'file', path })
const contents = (...shown: WhiteboardContent[]): WhiteboardView => ({ kind: 'contents', contents: shown })

/** Öffnet das Whiteboard einer Anordnung; `missing` gibt es im Ordner nicht mehr. */
async function openedOn(stored: WhiteboardView, missing: string[] = []) {
  const opened = await withFiles({
    a: { file: entry('Anordnung', { page: { title: 'Anordnung', view: stored } }), board: board('s1', 's2') }
  })
  vi.mocked(opened.api.app.missingFiles).mockResolvedValue(missing.map((path) => entryPath(path)))
  await opened.pick('Anordnung')
  await opened.settle()
  const paths = contentsOf(opened.view.view).map((content) => 'path' in content && content.path)
  return { ...opened, paths }
}

describe('Whiteboard einer Anordnung öffnen (app-whiteboards/06)', () => {
  it('eine Datei kommt in ihrem Tab nach vorn, mit der Zeichnung darüber', async () => {
    const { paths, store, strokes, name } = await openedOn(contents(file('README.md')))
    expect(paths).toEqual(['README.md'])
    expect([store.blank, strokes().length, name()]).toEqual([false, 2, 'Anordnung'])
  })

  it('mehrere Inhalte stehen wieder nebeneinander', async () => {
    const { paths, store, strokes } = await openedOn(contents(file('README.md'), file('docs/a.md')))
    expect(paths).toEqual(['README.md', 'docs/a.md'])
    expect([store.blank, strokes().length]).toEqual([false, 2])
  })

  it('fehlt eine der Dateien, öffnet sich die leere Fläche und keine halbe Anordnung', async () => {
    const { view, store, strokes } = await openedOn(contents(file('README.md'), file('weg.md')), ['weg.md'])
    expect(view.view.kind).toBe('grid')
    expect([store.blank, strokes().length]).toEqual([true, 2])
  })

  it('fehlt die einzige Datei oder ihr Worktree, öffnet sich die leere Fläche', async () => {
    const gone = await openedOn(contents(file('weg.md')), ['weg.md'])
    expect([gone.view.view.kind, gone.store.blank]).toEqual(['grid', true])
    gone.wrapper.unmount()
    const worktree = await openedOn(contents({ kind: 'worktreeFile', path: 'a.md', worktree: '.claude/worktrees/x' }))
    expect([worktree.view.view.kind, worktree.store.blank]).toEqual(['grid', true])
  })
})
