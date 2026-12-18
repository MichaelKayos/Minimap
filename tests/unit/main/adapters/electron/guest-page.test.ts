import { describe, expect, it } from 'vitest'
import type { AxNode } from '@src/main/adapters/electron/guest-cdp'
import { pageFactsOf, scanPage, wantedElements, type DomNode } from '@src/main/adapters/electron/guest-page'

let next = 1
const el = (localName: string, attributes: string[] = [], children: DomNode[] = [], extra: Partial<DomNode> = {}) =>
  ({ backendNodeId: next++, nodeType: 1, localName, attributes, children, ...extra }) satisfies DomNode
const text = (value: string): DomNode => ({ backendNodeId: next++, nodeType: 3, nodeValue: value })
const shadow = (type: string, children: DomNode[]): DomNode => ({
  backendNodeId: next++,
  nodeType: 11,
  shadowRootType: type,
  children
})

/** Ein Knoten im AX-Baum zum DOM-Knoten `dom`, unter `parent`. */
const ax = (dom: DomNode, role: string, name: string, parent?: AxNode): AxNode => ({
  nodeId: `ax-${dom.backendNodeId}`,
  ...(parent ? { parentId: parent.nodeId } : {}),
  role: { value: role },
  name: { value: name },
  backendDOMNodeId: dom.backendNodeId
})

describe('Seite für das Wiederfinden aus CDP', () => {
  it('Rolle und Name aus dem Baum, Schlüssel, Vorfahren mit Schlüssel und Pfad über offene Shadow Roots', () => {
    const button = el('button', ['data-testid', 'save', 'class', 'b a b', 'id', 'x'], [text('Speichern')])
    const inner = el('div', [], [button])
    const host = el('kp-form', [], [], { shadowRoots: [shadow('open', [inner])] })
    const form = el('form', ['data-testid', 'customer-form', 'aria-label', 'Kunde'], [host])
    const body = el('body', [], [form])
    const root: DomNode = { backendNodeId: next++, nodeType: 9, children: [el('html', [], [body])] }
    const formAx = ax(form, 'form', 'Kunde')
    const nodes = [formAx, ax(button, 'button', 'Speichern', formAx)]
    const scan = scanPage('file:///c/p.html#/kunden?x=1', root, nodes)
    expect(scan).toMatchObject({ route: '/kunden', keys: ['customer-form', 'save'], opaque: false })
    expect(scan.elements.find((item) => item.backendNodeId === button.backendNodeId)).toEqual({
      backendNodeId: button.backendNodeId,
      tag: 'button',
      role: 'button',
      name: 'Speichern',
      testId: 'save',
      htmlId: 'x',
      classes: ['a', 'b'],
      ancestors: [{ role: 'form', name: 'Kunde', key: 'customer-form' }],
      path: ['div', 'kp-form', 'form']
    })
  })

  it('geschlossene Shadow Roots und Canvas: nicht durchsucht, die Seite ist undurchsichtig', () => {
    const hiddenField = el('input', ['data-testid', 'search'])
    const closed = el('kp-filters', [], [], { shadowRoots: [shadow('closed', [hiddenField])] })
    const agent = el('input', [], [], { shadowRoots: [shadow('user-agent', [el('div')])] })
    const scan = scanPage('http://a/', el('body', [], [closed, agent]), [])
    expect(scan.opaque).toBe(true)
    expect(scan.keys).toEqual([])
    expect(scan.elements.map((item) => item.tag)).toEqual(['body', 'kp-filters', 'input'])
    expect(scanPage('http://a/', el('body', [], [el('canvas')]), []).opaque).toBe(true)
  })

  it('ein Name, der einen Eingabewert enthalten kann, wird zum Text ohne Felder', () => {
    const field = el('input', ['type', 'text'])
    const row = el('tr', [], [el('td', [], [text('Mira')]), el('td', [], [field])])
    const scan = scanPage('http://a/', el('table', [], [row]), [ax(row, 'row', 'Mira GEHEIM')])
    expect(scan.elements.find((item) => item.backendNodeId === row.backendNodeId)?.name).toBe('Mira')
  })

  it('ohne Knoten im Baum (display: none): Rolle, Name und Vorfahren aus dem DOM (S13)', () => {
    const link = el('a', ['href', '#/berichte'], [text(' Berichte ')])
    const nav = el('nav', ['aria-label', 'Hauptnavigation'], [el('ul', [], [el('li', [], [link])])])
    const scan = scanPage('http://a/', el('header', [], [nav]), [])
    expect(scan.elements.find((item) => item.backendNodeId === link.backendNodeId)).toMatchObject({
      role: 'link',
      name: 'Berichte',
      ancestors: [
        { role: 'listitem', name: '' },
        { role: 'list', name: '' },
        { role: 'navigation', name: 'Hauptnavigation' }
      ]
    })
  })

  it('Kandidaten nach Elementart und Schlüssel; Boxen in Dokumentkoordinaten, ohne Box verborgen', () => {
    const button = el('button', [], [text('A')])
    const link = el('a', ['href', '#'], [text('B')])
    const keyed = el('div', ['data-testid', 'save'])
    const heading = el('h1', [], [text('C')])
    const scan = scanPage('http://a/', el('main', [], [button, link, keyed, heading]), [
      ax(button, 'button', 'A'),
      ax(link, 'link', 'B'),
      ax(keyed, 'generic', ''),
      ax(heading, 'heading', 'C')
    ])
    const wanted = wantedElements(scan.elements, { roles: ['button'], keys: ['save'] })
    expect(wanted.map((item) => item.tag)).toEqual(['button', 'a', 'div'])
    const boxes = new Map([[button.backendNodeId, { x: 1, y: 2, width: 3, height: 4 }]])
    const facts = pageFactsOf(scan, wanted, boxes, { width: 800, height: 600 }, { x: 0, y: 100 })
    expect(facts.elements[0]?.box).toEqual({ x: 1, y: 102, width: 3, height: 4 })
    expect(facts.elements[1]?.box).toBeUndefined()
    expect(facts).toMatchObject({ route: '/', viewport: { width: 800, height: 600 }, opaque: false })
  })
})
