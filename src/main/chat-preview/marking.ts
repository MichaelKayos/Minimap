/**
 * Markieren im Studio (design-studio/13): Hover, Wahl eines Elements an einem
 * Punkt oder aus der Elementliste. Jede Anfrage nennt die Dokumentgeneration,
 * die die Oberfläche sieht (das eingefrorene Bild); eine ältere weist der Host
 * mit `stale-document` ab. Eine alte `backendNodeId` wird nie neu verwendet:
 * Nach Reload oder Navigation trifft die Oberfläche neu, und die Ziele der
 * Rückmeldungen werden neu gesucht (design-studio/19).
 */
import type { BrowserReason, TabId } from '../../shared/browser'
import type { ElementCandidate, MarkedElement, PageRect } from '../../shared/browser-marking'
import type { Refused } from '../../shared/file-problem'
import { reanchor, wantedBy, type AnchorFacts, type TargetMatch } from '../../shared/studio/reanchor'
import type { BrowserHost, CssPoint } from '../ports/browser-host'

type Answer<T> = T | Refused<BrowserReason>
type Host = Pick<BrowserHost, 'hitTest' | 'outline' | 'anchor' | 'candidates' | 'pageFacts'>

/** Ein Treffer unter dem Zeiger: der Knoten und sein Rahmen im Viewport. */
export interface HoverHit {
  backendNodeId: number
  box: PageRect
}

export function createMarking(host: Host) {
  async function mark(tabId: TabId, documentEpoch: number, backendNodeId: number): Promise<Answer<MarkedElement>> {
    const marked = await host.anchor({ tabId, documentEpoch, backendNodeId })
    if ('reason' in marked) return marked
    return { backendNodeId, documentEpoch, anchor: marked.anchor, box: marked.box }
  }

  return {
    async hover(tabId: TabId, documentEpoch: number, point: CssPoint): Promise<Answer<HoverHit>> {
      const node = await host.hitTest({ tabId, documentEpoch }, point)
      if ('reason' in node) return node
      const box = await host.outline(node)
      return 'reason' in box ? box : { backendNodeId: node.backendNodeId, box }
    },
    async pick(tabId: TabId, documentEpoch: number, point: CssPoint): Promise<Answer<MarkedElement>> {
      const node = await host.hitTest({ tabId, documentEpoch }, point)
      return 'reason' in node ? node : mark(tabId, documentEpoch, node.backendNodeId)
    },
    /** Ein Kandidat aus der Elementliste derselben Generation. */
    pickNode: mark,
    candidates: (tabId: TabId, documentEpoch: number): Promise<Answer<ElementCandidate[]>> =>
      host.candidates({ tabId, documentEpoch }),
    /**
     * Die Ziele auf dieser Dokumentgeneration wiederfinden (design-studio/19): eine
     * Abfrage der Seite für alle Anker, dann Bewertung und Entscheidung je Ziel.
     */
    async reanchor(
      tabId: TabId,
      documentEpoch: number,
      anchors: AnchorFacts[],
      gap?: number
    ): Promise<Answer<TargetMatch[]>> {
      if (!anchors.length) return []
      const page = await host.pageFacts({ tabId, documentEpoch }, wantedBy(anchors))
      return 'reason' in page ? page : reanchor(anchors, page, gap)
    }
  }
}
