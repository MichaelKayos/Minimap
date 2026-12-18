/**
 * Markieren am Gast über CDP (design-studio/13): Hit-Test, Umriss, Anker und die
 * Kandidaten der Elementliste. Die Seite bekommt keine Eingabe; der Treffer kommt
 * aus `DOM.getNodeForLocation`, der in Dokumentkoordinaten rechnet (gemessen mit
 * Electron 45.7.0: nach `scrollTo(0, 300)` trifft (50, 710) den Block bei y = 700),
 * während `DOM.getBoxModel` im Viewport antwortet. Die Oberfläche spricht nur in
 * CSS-Pixeln des Viewports; hier kommt der Rollweg dazu. Jede Abfrage geht über
 * `command` des Gastes und damit über dessen Prüfung der Dokumentgeneration.
 */
import * as v from 'valibot'
import type { BrowserReason, DocumentRef, NodeRef, ViewportSize } from '../../../shared/browser'
import type { ElementAnchor, ElementCandidate, PageRect } from '../../../shared/browser-marking'
import type { Refused } from '../../../shared/file-problem'
import type { PageFacts, PageWanted } from '../../../shared/studio/reanchor'
import type { CssPoint } from '../../ports/browser-host'
import { PAGE_FACTS, anchorOf, ancestorNodes, namedCandidates, pageFactsSchema, type FullAxNode } from './guest-anchor'
import { boxOf, isRefused, nodeAnswers, type AxNode } from './guest-cdp'
import { pageFactsOf, scanPage, wantedElements, type DomNode } from './guest-page'

type Answer<T> = T | Refused<BrowserReason>

interface MarkingOptions {
  command<T extends object>(document: DocumentRef, method: string, params: object): Promise<Answer<T>>
  computedStyle(node: NodeRef): Promise<Answer<{ name: string; value: string }[]>>
  url(): string
  /** Die Layoutgröße der Seite in CSS-Pixeln (Emulation oder Größe der View). */
  viewport(): ViewportSize
}

/** Die isolierte Welt des Studios; die Seite sieht sie nicht und kann ihre Hilfen nicht überschreiben. */
const WORLD = 'minimap-studio'
const GROUP = 'minimap-studio-anchor'

interface LayoutMetrics {
  cssVisualViewport?: { pageX?: number; pageY?: number }
}

/** Wie weit die Seite gerollt ist, in CSS-Pixeln; auch für Aufnahmen (design-studio/14). */
export async function scrollOfPage(
  command: <T extends object>(document: DocumentRef, method: string, params: object) => Promise<Answer<T>>,
  document: DocumentRef
): Promise<Answer<{ x: number; y: number }>> {
  const metrics = await command<LayoutMetrics>(document, 'Page.getLayoutMetrics', {})
  if (isRefused(metrics)) return metrics
  return { x: metrics.cssVisualViewport?.pageX ?? 0, y: metrics.cssVisualViewport?.pageY ?? 0 }
}

export function createMarking({ command, computedStyle, url, viewport }: MarkingOptions) {
  /** Die isolierte Welt je Dokumentgeneration. */
  let world: { documentEpoch: number; contextId: number } | undefined

  const scrollOf = (document: DocumentRef) => scrollOfPage(command, document)

  async function worldOf(document: DocumentRef): Promise<Answer<number>> {
    if (world?.documentEpoch === document.documentEpoch) return world.contextId
    const tree = await command<{ frameTree?: { frame?: { id?: string } } }>(document, 'Page.getFrameTree', {})
    if (isRefused(tree)) return tree
    const created = await command<{ executionContextId?: number }>(document, 'Page.createIsolatedWorld', {
      frameId: tree.frameTree?.frame?.id,
      worldName: WORLD,
      grantUniveralAccess: false
    })
    if (isRefused(created)) return created
    if (created.executionContextId === undefined) return { reason: 'failed' }
    world = { documentEpoch: document.documentEpoch, contextId: created.executionContextId }
    return created.executionContextId
  }

  /** `PAGE_FACTS` am Element, die semantischen Vorfahren als Argumente. */
  async function pageFacts(node: NodeRef, ancestors: AxNode[]) {
    const contextId = await worldOf(node)
    if (isRefused(contextId)) return contextId
    const resolve = (backendNodeId: number | undefined) =>
      command<{ object?: { objectId?: string } }>(node, 'DOM.resolveNode', {
        backendNodeId,
        executionContextId: contextId,
        objectGroup: GROUP
      })
    const self = await resolve(node.backendNodeId)
    if (isRefused(self)) return self
    const others = await Promise.all(ancestors.map((ancestor) => resolve(ancestor.backendDOMNodeId)))
    const called = await command<{ result?: { value?: unknown }; exceptionDetails?: object }>(
      node,
      'Runtime.callFunctionOn',
      {
        objectId: self.object?.objectId,
        functionDeclaration: PAGE_FACTS,
        arguments: others.map((other) =>
          isRefused(other) || !other.object?.objectId ? { value: null } : { objectId: other.object.objectId }
        ),
        returnByValue: true,
        silent: true
      }
    )
    void command(node, 'Runtime.releaseObjectGroup', { objectGroup: GROUP })
    if (isRefused(called)) return called
    const parsed = v.safeParse(pageFactsSchema, called.result?.value)
    return parsed.success && !called.exceptionDetails ? parsed.output : { reason: 'failed' as const }
  }

  return {
    /** Der Knoten unter einem Punkt des Viewports (CSS-Pixel). */
    async hitTest(document: DocumentRef, point: CssPoint): Promise<Answer<NodeRef>> {
      const scroll = await scrollOf(document)
      if (isRefused(scroll)) return scroll
      const hit = await command<{ backendNodeId: number }>(document, 'DOM.getNodeForLocation', {
        x: Math.round(point.x + scroll.x),
        y: Math.round(point.y + scroll.y),
        includeUserAgentShadowDOM: false,
        ignorePointerEventsNone: true
      })
      return isRefused(hit) ? hit : { ...document, backendNodeId: hit.backendNodeId }
    },

    /** Der Rahmen eines Knotens im Viewport, für die Markierung über dem Bild. */
    async outline(node: NodeRef): Promise<Answer<PageRect>> {
      const box = await command<{ model: { border: number[] } }>(node, 'DOM.getBoxModel', {
        backendNodeId: node.backendNodeId
      })
      return isRefused(box) ? box : boxOf(box.model.border)
    },

    /** Der Anker zum Wiederfinden (Spike 05) und der Rahmen im Viewport. */
    async anchor(node: NodeRef): Promise<Answer<{ anchor: ElementAnchor; box: PageRect }>> {
      const answers = await nodeAnswers(command, node)
      if (isRefused(answers)) return answers
      const scroll = await scrollOf(node)
      if (isRefused(scroll)) return scroll
      const computed = await computedStyle(node)
      if (isRefused(computed)) return computed
      const page = await pageFacts(node, ancestorNodes(node.backendNodeId, answers.axNodes))
      if (isRefused(page)) return page
      const anchor = anchorOf({
        backendNodeId: node.backendNodeId,
        url: url(),
        viewport: viewport(),
        scroll,
        // Nur die Attribute, die der Anker liest; `value` und alle anderen gehen nicht weiter.
        node: { localName: answers.node.localName ?? '', attributes: answers.node.attributes ?? [] },
        axNodes: answers.axNodes,
        border: answers.border,
        computed,
        page
      })
      return { anchor, box: boxOf(answers.border) }
    },

    /**
     * Die Seite für das Wiederfinden (design-studio/19): DOM mit offenen und
     * geschlossenen Shadow Roots, der ganze Accessibility-Baum und die Boxen der
     * Elemente, die als Kandidat in Frage kommen. Ein Element ohne Box (`failed`)
     * ist nicht gerendert; jede andere Ablehnung beendet die Suche.
     */
    async pageFacts(document: DocumentRef, wanted: PageWanted): Promise<Answer<PageFacts>> {
      const dom = await command<{ root?: DomNode }>(document, 'DOM.getDocument', { depth: -1, pierce: true })
      if (isRefused(dom)) return dom
      const ax = await command<{ nodes?: AxNode[] }>(document, 'Accessibility.getFullAXTree', {})
      if (isRefused(ax)) return ax
      const scroll = await scrollOf(document)
      if (isRefused(scroll)) return scroll
      if (!dom.root) return { reason: 'failed' }
      const scan = scanPage(url(), dom.root, ax.nodes ?? [])
      const elements = wantedElements(scan.elements, wanted)
      const answers = await Promise.all(
        elements.map((element) =>
          command<{ model: { border: number[] } }>(document, 'DOM.getBoxModel', {
            backendNodeId: element.backendNodeId
          })
        )
      )
      const stopped = answers.find((answer) => isRefused(answer) && answer.reason !== 'failed')
      if (stopped && isRefused(stopped)) return stopped
      const boxes = new Map(
        elements.map((element, index) => {
          const answer = answers[index]
          return [element.backendNodeId, !answer || isRefused(answer) ? undefined : boxOf(answer.model.border)]
        })
      )
      return pageFactsOf(scan, elements, boxes, viewport(), scroll)
    },

    /** Die benannten Elemente der Seite aus dem ganzen Accessibility-Baum. */
    async candidates(document: DocumentRef): Promise<Answer<ElementCandidate[]>> {
      const tree = await command<{ nodes: FullAxNode[] }>(document, 'Accessibility.getFullAXTree', {})
      return isRefused(tree) ? tree : namedCandidates(tree.nodes)
    }
  }
}
