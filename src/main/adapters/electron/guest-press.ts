/**
 * Ein Klick im Prüftab über CDP (design-studio/20, Konzept §8 „Prüfschritt“):
 * den Knoten der Dokumentgeneration auflösen, in Sicht rollen und `click()`
 * auslösen. Keine Tastatur, kein Text, nur dieser eine Schritt.
 */
import type { BrowserReason, NodeRef } from '../../../shared/browser'
import type { Refused } from '../../../shared/file-problem'
import { isRefused } from './guest-cdp'
import type { GuestCommand } from './guest-inspect'

const CLICK = 'function () { this.scrollIntoView({ block: "center" }); this.click(); }'

export function createPress(command: GuestCommand, visible = () => true) {
  return async function press(
    node: NodeRef,
    allowed: () => boolean = () => true
  ): Promise<true | Refused<BrowserReason>> {
    const resolved = await command<{ object?: { objectId?: string } }>(node, 'DOM.resolveNode', {
      backendNodeId: node.backendNodeId
    })
    if (isRefused(resolved)) return resolved
    const objectId = resolved.object?.objectId
    if (!objectId) return { reason: 'failed' }
    if (!visible() || !allowed()) return { reason: 'blocked-origin' }
    const clicked = await command<{ exceptionDetails?: unknown }>(node, 'Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: CLICK,
      userGesture: true
    })
    if (isRefused(clicked)) return clicked
    return clicked.exceptionDetails ? { reason: 'failed' } : true
  }
}
