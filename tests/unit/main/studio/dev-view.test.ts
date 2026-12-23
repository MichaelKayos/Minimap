/** Die Ansicht des Dev-Browsers im Fenster der Umgebung (agent-driven-interactions/61): Frage und Antwort. */
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createDevViews } from '@src/main/studio/dev-view'

const env = '/projekt' as AbsolutePath
const target = { prototypeId: 'pr-01m9fht620fjwa6c2v', source: { kind: 'file' as const, path: 'docs/a.html' } }
const page = (pageId: number) => ({ pageId, isClosed: () => false, send: vi.fn() })

function rig(pages: ReturnType<typeof page>[], focused?: number, bound: (view: string) => boolean = () => false) {
  let expire: (() => void) | undefined
  const views = createDevViews({
    pagesOf: () => pages,
    focused: () => focused,
    bound,
    timer: (_ms, done) => {
      expire = done
      return { dispose: () => (expire = undefined) }
    }
  })
  return { views, expire: () => expire?.() }
}

describe('Ansicht des Dev-Browsers im Fenster (agent-driven-interactions/61)', () => {
  it('fragt nur das Fenster mit dem Fokus und zählt nur dessen Antwort für diese Ansicht', async () => {
    const [one, two] = [page(1), page(2)]
    const { views } = rig([one, two], 2)
    const shown = views.show(env, target, 'dv-1')
    expect(one.send).not.toHaveBeenCalled()
    expect(two.send).toHaveBeenCalledExactlyOnceWith('studio-dev.show', { view: 'dv-1', ...target })
    views.shown({ pageId: 1 }, 'dv-1', 'shown')
    views.shown({ pageId: 2 }, 'dv-9', 'shown')
    views.shown({ pageId: 2 }, 'dv-1', 'shown')
    expect(await shown).toEqual({ ok: true })
  })

  it('ohne Fenster der Umgebung no-window; ein offener Entwurf bleibt und heißt draft-open', async () => {
    expect(await rig([]).views.show(env, target, 'dv-1')).toEqual({ reason: 'no-window' })
    const { views } = rig([page(1)])
    const shown = views.show(env, target, 'dv-1')
    views.shown({ pageId: 1 }, 'dv-1', 'draft-open')
    expect(await shown).toEqual({ reason: 'draft-open' })
  })

  it('ohne Antwort in der Frist view-failed; eine späte Antwort ändert nichts mehr', async () => {
    const { views, expire } = rig([page(1)])
    const shown = views.show(env, target, 'dv-1')
    expire()
    views.shown({ pageId: 1 }, 'dv-1', 'shown')
    expect(await shown).toEqual({ reason: 'view-failed' })
    const again = views.show(env, target, 'dv-2')
    views.shown({ pageId: 1 }, 'dv-2', 'failed')
    expect(await again).toEqual({ reason: 'view-failed' })
  })

  it('eine späte Antwort „gezeigt“ ohne Bindung: Das Fenster gibt die Ansicht wieder frei (A7)', async () => {
    const one = page(1)
    const { views, expire } = rig([one])
    const shown = views.show(env, target, 'dv-1')
    expire()
    expect(await shown).toEqual({ reason: 'view-failed' })
    one.send.mockClear()
    views.shown({ pageId: 2 }, 'dv-1', 'shown')
    expect(one.send).not.toHaveBeenCalled()
    views.shown({ pageId: 1 }, 'dv-1', 'shown')
    expect(one.send.mock.calls).toEqual([['studio-dev.released', { view: 'dv-1', prototypeId: target.prototypeId }]])
    views.shown({ pageId: 1 }, 'dv-1', 'shown')
    expect(one.send).toHaveBeenCalledOnce()
  })

  it('eine späte Antwort für eine Ansicht, die noch gebunden ist, lässt sie gehalten', async () => {
    const one = page(1)
    const { views, expire } = rig([one], undefined, () => true)
    const shown = views.show(env, target, 'dv-1')
    expire()
    await shown
    one.send.mockClear()
    views.shown({ pageId: 1 }, 'dv-1', 'shown')
    expect(one.send).not.toHaveBeenCalled()
  })
})
