import { environments } from '../../shared/contract/environments'
import type { OutputOf } from '../../shared/contract/define'
import { publish } from '../page/publish'
import type { ScopeOf, WindowScope } from '../page/window-scope'
import type { Page } from '../ports/page'
import type { WindowRegistry } from '../ports/window-registry'
import type { EnvironmentOpener } from './open-environment'

type Result = OutputOf<typeof environments.transferDraft>
type Target = NonNullable<Awaited<ReturnType<EnvironmentOpener['openForDraft']>>>

interface Offer {
  target: Target
  requestId: number
  text: string
  receiver?: WindowScope
  finish(result: Result): void
  dispose(): void
}

/** Eine Startseite, ein Auftrag. Der Text bleibt bis zur einmaligen Abholung im Hauptprozess. */
export function createDraftHandoff(
  open: EnvironmentOpener['openForDraft'],
  registry: Pick<WindowRegistry, 'startPage' | 'environmentOf' | 'closePage'>,
  scopeOf: ScopeOf
) {
  let busy = false
  let sequence = 0
  let pending: Offer | undefined

  function offer(target: Target, text: string, source: WindowScope): Promise<Result> {
    return new Promise((resolve) => {
      const current: Offer = {
        target,
        text,
        requestId: ++sequence,
        dispose() {
          current.finish('unavailable')
        },
        finish(result) {
          if (pending !== current) return
          pending = undefined
          clearTimeout(timer)
          source.disown(current)
          current.receiver?.disown(current)
          resolve(result)
        }
      }
      // Beim Kaltstart kann eine neue Projektansicht länger als eine Minute laden.
      const timer = setTimeout(() => current.dispose(), 120_000)
      pending = current
      source.own(current)
      // Neue Fenster holen von sich aus ab. Bereits geladene brauchen den Hinweis.
      try {
        publish(target.page, environments.draftAvailable, undefined)
      } catch {
        current.dispose()
      }
    })
  }

  async function transferDraft(
    input: { path: string | null; text: string; keepOpen?: true },
    sender: Page
  ): Promise<Result> {
    if (registry.startPage()?.id !== sender.id) return 'unavailable'
    if (busy) return 'busy'
    busy = true
    const source = scopeOf(sender)
    try {
      const target = await open(input.path, sender)
      if (target === null) return 'cancelled'
      if (!target || !source.alive || target.page.isDestroyed()) return 'unavailable'
      const result = await offer(target, input.text, source)
      if (result === 'accepted' && !input.keepOpen && source.alive) registry.closePage(sender.id)
      return result
    } finally {
      busy = false
    }
  }

  function forSender(sender: Page) {
    if (pending?.target.page.id !== sender.id) return undefined
    return registry.environmentOf(sender)?.path === pending.target.path ? pending : undefined
  }

  function takeDraft(_input: undefined, sender: Page) {
    const current = forSender(sender)
    if (!current || current.receiver || sender.isDestroyed()) return null
    // Der erste Seitenaufbau beendet den vorigen Bereich. Erst hier gehört der Auftrag zur geladenen Seite.
    current.receiver = scopeOf(sender)
    current.receiver.own(current)
    return { requestId: current.requestId, text: current.text }
  }

  function answerDraft(answer: { requestId: number; accepted: boolean }, sender: Page) {
    const current = forSender(sender)
    if (!current?.receiver || current.requestId !== answer.requestId) return false
    current.finish(answer.accepted ? 'accepted' : 'busy')
    return true
  }

  return { transferDraft, takeDraft, answerDraft }
}
