import { terminal } from '../../../shared/contract/terminal'
import type { SessionId } from '../../../shared/brands'
import { publish } from '../../page/publish'
import { WindowPart, type ConnectionScopes } from '../../page/connection-scope'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'

interface FocusDependencies {
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  sessions: Pick<Sessions, 'sessionInEnvironment'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage' | 'pages'>
  terminals: Pick<Terminals, 'terminalOwner' | 'resumingWindow'>
}

interface Target {
  page: WindowConnection
  showSession: boolean
}

interface Permit {
  id: number
  expires: number
  focus(): boolean
}

interface FocusSlot {
  latest: number
  permit?: Permit | undefined
  dispose(): void
}

/** Die Prüfung darf auf Dateien warten. Das Fokussieren tut es nicht. */
export function terminalWindowFocus({ scopes, sessions, registry, terminals }: FocusDependencies) {
  const slots = new WindowPart<FocusSlot>()
  let sequence = 0

  function targetOf(sessionId: SessionId, includeResuming: boolean): Target | undefined {
    const owner = terminals.terminalOwner(sessionId)
    if (owner) return { page: owner, showSession: true }
    if (!includeResuming) return undefined
    const resuming = terminals.resumingWindow(sessionId)
    const page = registry.pages().find(({ id }) => id === resuming)
    return page && { page, showSession: false }
  }

  async function prepare(
    sessionId: SessionId,
    asking: WindowConnection,
    includeResuming: boolean
  ): Promise<false | { permit: number }> {
    const sourceScope = scopes.scopeOf(asking)
    if (!sourceScope.alive || asking.isClosed()) return false
    const slot = slots.of(sourceScope, () => ({
      latest: 0,
      permit: undefined,
      dispose() {
        this.permit = undefined
      }
    }))
    const id = ++sequence
    slot.latest = id
    slot.permit = undefined
    const path = registry.environmentOf(asking)?.path
    const target = targetOf(sessionId, includeResuming)
    if (!path || !target || target.page.id === asking.id || target.page.isClosed()) return false
    const targetScope = scopes.scopeOf(target.page)
    const targetPath = registry.environmentOf(target.page)?.path
    const currentTarget = (): Target | undefined => {
      if (!sourceScope.alive || asking.isClosed() || registry.environmentOf(asking)?.path !== path) return undefined
      if (!targetScope.alive || target.page.isClosed() || registry.environmentOf(target.page)?.path !== targetPath)
        return undefined
      const current = targetOf(sessionId, includeResuming)
      return current?.page === target.page ? current : undefined
    }

    if (!(await sessions.sessionInEnvironment(path, sessionId)) || slot.latest !== id || !currentTarget()) return false
    slot.permit = {
      id,
      expires: Date.now() + 3_000,
      focus() {
        const current = currentTarget()
        if (!current) return false
        registry.focusPage(current.page.pageId)
        if (current.showSession && currentTarget()?.showSession) publish(current.page, terminal.show, sessionId)
        return true
      }
    }
    return { permit: id }
  }

  function focus(id: number, asking: WindowConnection): boolean {
    const slot = slots.find(scopes.scopeOf(asking))
    const permit = slot?.permit
    if (!slot || permit?.id !== id) return false
    slot.permit = undefined
    return Date.now() < permit.expires && permit.focus()
  }

  return { prepare, focus }
}
