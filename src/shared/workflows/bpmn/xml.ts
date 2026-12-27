import { DOMParser } from '@xmldom/xmldom'

export const ns = {
  bpmn: 'http://www.omg.org/spec/BPMN/20100524/MODEL',
  bpmndi: 'http://www.omg.org/spec/BPMN/20100524/DI',
  dc: 'http://www.omg.org/spec/DD/20100524/DC',
  di: 'http://www.omg.org/spec/DD/20100524/DI',
  mm: 'urn:minimap:workflows:1'
}
export const tasks = new Map<string, string>([
  ['startEvent', 'start'],
  ['endEvent', 'end'],
  ['userTask', 'human'],
  ['serviceTask', 'service'],
  ['exclusiveGateway', 'exclusive'],
  ['parallelGateway', 'parallel'],
  ['subProcess', 'subprocess'],
  ['callActivity', 'call']
])
export interface BpmnMetadata {
  targetNamespace: string
  id?: string | undefined
  isExecutable?: string | undefined
}

export function parseDocument(text: string) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text) || text.includes('\0') || text.length > 1_000_000) return undefined
  let failed = false
  const parser = new DOMParser({
    errorHandler: () => {
      failed = true
    }
  })
  const document = parser.parseFromString(text, 'application/xml')
  return failed ? undefined : document
}

function element(n: ChildNode): n is Element {
  return n.nodeType === 1
}
export function children(parent: Node) {
  return Array.from(parent.childNodes).filter(element)
}

// Jedes nicht abgebildete Element und Attribut sperrt den Import. Damit kann kein
// späterer Speichervorgang unbemerkt fremde Erweiterungen überschreiben.
export function createReader() {
  const used = new Set<Node>()
  let invalid = false
  function attr(e: Element, name: string) {
    const attribute = name.startsWith('mm:') ? e.getAttributeNodeNS(ns.mm, name.slice(3)) : e.getAttributeNode(name)
    if (!attribute) return undefined
    used.add(attribute)
    return attribute.value
  }
  function all(parent: Node, name: string, uri: string = ns.bpmn) {
    const found = children(parent).filter((e) => e.localName === name && e.namespaceURI === uri)
    for (const e of found) used.add(e)
    return found
  }
  function one(parent: Node, name: string, uri?: string) {
    const found = all(parent, name, uri)
    if (found.length > 1) invalid = true
    return found[0]
  }
  function value(e: Element) {
    for (const node of Array.from(e.childNodes)) {
      if (node.nodeType === 3 || node.nodeType === 4) used.add(node)
    }
    return e.textContent ?? ''
  }
  function covered(node: ChildNode): boolean {
    if (node.nodeType === 3 && !node.nodeValue?.trim()) return true
    if (node.nodeType === 7 && node.nodeName === 'xml' && node.parentNode?.nodeType === 9) return true
    if (!used.has(node)) return false
    if (!element(node)) return true
    return (
      Array.from(node.attributes).every((a) => a.namespaceURI === 'http://www.w3.org/2000/xmlns/' || used.has(a)) &&
      Array.from(node.childNodes).every(covered)
    )
  }
  function complete(document: Document) {
    return !invalid && Array.from(document.childNodes).every(covered)
  }
  return {
    attr,
    all,
    one,
    value,
    complete,
    accept: (e: Element) => used.add(e),
    reject: () => {
      invalid = true
    }
  }
}
export type Reader = ReturnType<typeof createReader>
