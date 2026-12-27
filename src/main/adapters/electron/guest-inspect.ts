/**
 * Die Fakten eines Elements im Gast über CDP (design-studio/10, Spike 03): DOM,
 * Barrierefreiheitsbaum, Box und berechneter Stil. DOM und CSS werden je Dokument
 * einmal eingeschaltet.
 */
import type { BrowserReason, NodeRef } from '../../../shared/browser'
import type { Refused } from '../../../shared/file-problem'
import type { DocumentRef, ElementFacts } from '../../ports/browser-host'
import { elementFacts, isRefused, nodeAnswers } from './guest-cdp'

type Answer<T> = T | Refused<BrowserReason>

/** Ein CDP-Befehl an das Dokument; abgewiesen, wenn es nicht mehr gilt. */
export type GuestCommand = <T extends object>(
  document: DocumentRef,
  method: string,
  params: object
) => Promise<Answer<T>>

export function createInspector(command: GuestCommand): {
  describe(node: NodeRef): Promise<Answer<ElementFacts>>
  /** Der berechnete Stil eines Knotens; auch für den Anker beim Markieren (design-studio/13). */
  computedStyle(node: NodeRef): Promise<Answer<{ name: string; value: string }[]>>
} {
  /** Die Generation, für die DOM und CSS eingeschaltet und das Dokument geholt sind. */
  let domEpoch = -1

  /** DOM und CSS je Dokument einschalten und das Dokument holen (für `pushNodesByBackendIdsToFrontend`). */
  async function prepareDom(document: DocumentRef): Promise<Refused<BrowserReason> | undefined> {
    if (domEpoch === document.documentEpoch) return undefined
    for (const [method, params] of [
      ['DOM.enable', {}],
      ['CSS.enable', {}],
      ['DOM.getDocument', { depth: 0 }]
    ] as const) {
      const answer = await command(document, method, params)
      if (isRefused(answer)) return answer
    }
    domEpoch = document.documentEpoch
    return undefined
  }

  async function computedStyle(node: NodeRef): Promise<Answer<{ name: string; value: string }[]>> {
    const ready = await prepareDom(node)
    if (ready) return ready
    const pushed = await command<{ nodeIds: number[] }>(node, 'DOM.pushNodesByBackendIdsToFrontend', {
      backendNodeIds: [node.backendNodeId]
    })
    if (isRefused(pushed)) return pushed
    const style = await command<{ computedStyle: { name: string; value: string }[] }>(
      node,
      'CSS.getComputedStyleForNode',
      { nodeId: pushed.nodeIds[0] }
    )
    return isRefused(style) ? style : style.computedStyle
  }

  return {
    computedStyle,
    async describe(node) {
      const answers = await nodeAnswers(command, node)
      if (isRefused(answers)) return answers
      const computed = await computedStyle(node)
      if (isRefused(computed)) return computed
      return elementFacts({ backendNodeId: node.backendNodeId, ...answers, computed })
    }
  }
}
