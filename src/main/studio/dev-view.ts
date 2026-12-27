/**
 * Die Ansicht des Dev-Browsers im Fenster (agent-driven-interactions/61): Der Hauptprozess bittet genau ein Fenster
 * der Umgebung (das mit dem Fokus, sonst das erste), den Prototyp zu zeigen, und wartet auf dessen Antwort. Ohne
 * Fenster `no-window`; meldet das Fenster einen offenen Entwurf, `draft-open`; sonst und ohne Antwort in der Frist
 * `view-failed`.
 * Eine Antwort zählt nur vom gefragten Fenster und nur für die gefragte Ansicht. Kommt „gezeigt“ erst nach der Frist
 * und bindet keine Bindung die Ansicht, gibt das Fenster sie gleich wieder frei (`released`): Es hält sonst eine
 * Nutzeransicht fest, die keine Bindung mehr freigibt.
 */
import type { AbsolutePath } from '../../shared/brands'
import { studioDev, type DEV_SHOWN } from '../../shared/contract/studio-dev'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { DevShow } from './dev-browser'
import { defaultTimer } from './timer'

type Page = Pick<WindowConnection, 'pageId' | 'isClosed' | 'send'>
type Shown = { ok: true } | { reason: StudioRefusal }

/** So lange wartet der Hauptprozess auf die Antwort des Fensters. */
const SHOW_WAIT_MS = 10_000

interface DevViewParts {
  /** Die offenen Fenster dieser Umgebung. */
  pagesOf(environment: AbsolutePath): Page[]
  /** Die Nummer der Seite mit dem Fokus, wenn eine. */
  focused(): number | undefined
  /** Ob eine Bindung die Ansicht `view` hält; erst bei einer späten Antwort gefragt. */
  bound?: ((view: string) => boolean) | undefined
  timer?: (ms: number, done: () => void) => Disposable
}

export function createDevViews(parts: DevViewParts) {
  const timer = parts.timer ?? defaultTimer
  const waiting = new Map<string, { pageId: number; done: (shown: Shown) => void }>()
  /** Ansichten, deren Frist ablief, mit dem gefragten Fenster: Eine späte Antwort gibt sie frei. */
  const expired = new Map<string, { page: Page; prototypeId: string }>()

  const show: DevShow = (environment, target, view) =>
    new Promise<Shown>((resolve) => {
      const pages = parts.pagesOf(environment).filter((page) => !page.isClosed())
      const focused = parts.focused()
      const page = pages.find(({ pageId }) => pageId === focused) ?? pages[0]
      if (!page) return resolve({ reason: 'no-window' })
      expired.delete(view)
      const expiry = timer(SHOW_WAIT_MS, () => {
        if (waiting.get(view)?.done === done) expired.set(view, { page, prototypeId: target.prototypeId })
        done({ reason: 'view-failed' })
      })
      function done(shown: Shown): void {
        if (waiting.get(view)?.done !== done) return
        waiting.delete(view)
        expiry.dispose()
        resolve(shown)
      }
      waiting.get(view)?.done({ reason: 'view-failed' })
      waiting.set(view, { pageId: page.pageId, done })
      publish(page, studioDev.show, { view, prototypeId: target.prototypeId, source: target.source })
    })

  function late(sender: Pick<WindowConnection, 'pageId'>, view: string, outcome: (typeof DEV_SHOWN)[number]): void {
    const asked = expired.get(view)
    if (asked?.page.pageId !== sender.pageId) return
    expired.delete(view)
    if (outcome === 'shown' && !parts.bound?.(view))
      publish(asked.page, studioDev.released, { view, prototypeId: asked.prototypeId })
  }

  return {
    show,
    /** Die Antwort des Fensters auf `show`. */
    shown(sender: Pick<WindowConnection, 'pageId'>, view: string, outcome: (typeof DEV_SHOWN)[number]): void {
      const entry = waiting.get(view)
      if (!entry) return late(sender, view, outcome)
      if (entry.pageId !== sender.pageId) return
      entry.done(outcome === 'shown' ? { ok: true } : { reason: outcome === 'draft-open' ? outcome : 'view-failed' })
    }
  }
}

export type DevViews = ReturnType<typeof createDevViews>
