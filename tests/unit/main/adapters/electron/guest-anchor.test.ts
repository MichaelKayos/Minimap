import { describe, expect, it } from 'vitest'
import {
  PAGE_FACTS,
  anchorOf,
  ancestorNodes,
  namedCandidates,
  pageFactsSchema,
  type FullAxNode
} from '@src/main/adapters/electron/guest-anchor'
import type { AxNode } from '@src/main/adapters/electron/guest-cdp'
import * as v from 'valibot'

// Nach dem AX-Baum, den Electron 45.7.0 für ein Formular mit gefülltem Feld liefert (gemessen).
const axNodes: AxNode[] = [
  { nodeId: '1', role: { value: 'RootWebArea' }, name: { value: '' }, backendDOMNodeId: 1 },
  { nodeId: '9', parentId: '1', role: { value: 'main' }, name: { value: '' }, backendDOMNodeId: 9 },
  { nodeId: '14', parentId: '9', role: { value: 'region' }, name: { value: 'Formular' }, backendDOMNodeId: 14 },
  { nodeId: '15', parentId: '14', role: { value: 'generic' }, name: { value: '' }, backendDOMNodeId: 15 },
  { nodeId: '17', parentId: '15', role: { value: 'LabelText' }, name: { value: '' }, backendDOMNodeId: 17 },
  {
    nodeId: '19',
    parentId: '17',
    role: { value: 'textbox' },
    name: { value: 'Name' },
    value: { value: 'GETIPPT' },
    backendDOMNodeId: 19
  } as AxNode
]

const page = {
  path: ['label', 'div', 'section'],
  keys: ['main-area', 'form-sec', 'create', 'name-field'],
  self: { unsafe: false, text: '', key: 'name-field' },
  ancestors: [
    { unsafe: false, text: '', key: 'form-sec' },
    { unsafe: false, text: '', key: 'main-area' }
  ]
}

const answers = {
  backendNodeId: 19,
  url: 'http://localhost:5173/app/#/kunden?seite=2',
  viewport: { width: 1440, height: 900 },
  scroll: { x: 0, y: 300 },
  node: {
    localName: 'input',
    attributes: ['id', 'field', 'class', 'wide  input wide', 'data-testid', 'name-field', 'value', 'GEHEIM']
  },
  axNodes,
  border: [20, 100, 220, 100, 220, 130, 20, 130],
  computed: [
    { name: 'display', value: 'inline-block' },
    { name: 'cursor', value: 'text' }
  ],
  page
}

describe('Anker eines markierten Elements (Spike 05)', () => {
  it('nimmt Route, Viewport, Tag, Rolle und Name aus dem Baum, Schlüssel, id, Klassen, Vorfahren, Pfad, Box im Dokument, Stile und Schlüsselliste', () => {
    expect(anchorOf(answers)).toEqual({
      route: '/kunden',
      viewport: { width: 1440, height: 900 },
      tag: 'input',
      role: 'textbox',
      name: 'Name',
      testId: 'name-field',
      htmlId: 'field',
      classes: ['input', 'wide'],
      ancestors: [
        { role: 'region', name: 'Formular', key: 'form-sec' },
        { role: 'main', name: '', key: 'main-area' }
      ],
      path: ['label', 'div', 'section'],
      box: { x: 20, y: 400, width: 200, height: 30 },
      styles: { display: 'inline-block' },
      keys: ['main-area', 'form-sec', 'create', 'name-field']
    })
  })

  it('trägt nie den Wert eines Feldes, weder aus dem Baum noch aus dem Attribut', () => {
    const text = JSON.stringify(anchorOf(answers))
    expect(text).not.toContain('GETIPPT')
    expect(text).not.toContain('GEHEIM')
  })

  it('ersetzt einen Namen, der ein eingebettetes Feld enthält, durch den Text ohne Felder', () => {
    const button: AxNode[] = [
      { nodeId: '1', role: { value: 'form' }, name: { value: 'Name GETIPPT' }, backendDOMNodeId: 1 },
      {
        nodeId: '2',
        parentId: '1',
        role: { value: 'button' },
        name: { value: 'Speichern GEHEIM' },
        backendDOMNodeId: 2
      }
    ]
    const anchor = anchorOf({
      ...answers,
      backendNodeId: 2,
      node: { localName: 'button', attributes: [] },
      axNodes: button,
      page: {
        ...page,
        self: { unsafe: true, text: 'Speichern', key: null },
        ancestors: [{ unsafe: true, text: 'Name', key: null }]
      }
    })
    expect(anchor.name).toBe('Speichern')
    expect(anchor.ancestors).toEqual([{ role: 'form', name: 'Name' }])
    expect(JSON.stringify(anchor)).not.toMatch(/GEHEIM|GETIPPT/u)
  })

  it('fällt ohne Baum auf den Tag zurück und lässt leere Angaben weg', () => {
    const anchor = anchorOf({ ...answers, node: { localName: 'div', attributes: [] }, axNodes: [] })
    expect(anchor).toMatchObject({ tag: 'div', role: 'div', name: '', classes: [], ancestors: [] })
    expect(anchor).not.toHaveProperty('testId')
    expect(anchor).not.toHaveProperty('htmlId')
  })

  it('nimmt nur semantische Vorfahren: Beschriftung und generische Hüllen zählen nicht', () => {
    expect(ancestorNodes(19, axNodes).map((node) => node.role?.value)).toEqual(['region', 'main'])
  })
})

describe('Funktion in der isolierten Welt', () => {
  it('liest nie value und prüft ihre Antwort', () => {
    expect(PAGE_FACTS).not.toMatch(/\.value\b/u)
    expect(PAGE_FACTS).toContain('data-testid')
    expect(
      v.safeParse(pageFactsSchema, { path: [], keys: [], self: { unsafe: false, text: '', key: null }, ancestors: [] })
        .success
    ).toBe(true)
    expect(
      v.safeParse(pageFactsSchema, { path: ['a', 'b', 'c', 'd'], keys: [], self: {}, ancestors: [] }).success
    ).toBe(false)
  })
})

describe('Kandidaten der Elementliste', () => {
  // Wie gemessen: Knopf mit Feld, Gruppe mit Verweis auf ein Label mit Feld, Feld mit eigenem Label.
  const tree: FullAxNode[] = [
    {
      nodeId: '1',
      role: { value: 'RootWebArea' },
      name: { value: 'Kunden' },
      backendDOMNodeId: 1,
      childIds: ['2', '3', '5', '7', '9', '10']
    },
    { nodeId: '2', parentId: '1', role: { value: 'button' }, name: { value: 'Kunde anlegen' }, backendDOMNodeId: 2 },
    {
      nodeId: '3',
      parentId: '1',
      role: { value: 'button' },
      name: { value: 'Speichern GEHEIM' },
      backendDOMNodeId: 3,
      childIds: ['4']
    },
    { nodeId: '4', parentId: '3', role: { value: 'textbox' }, name: { value: '' }, backendDOMNodeId: 4 },
    {
      nodeId: '5',
      parentId: '1',
      role: { value: 'LabelText' },
      name: { value: '' },
      backendDOMNodeId: 5,
      childIds: ['6']
    },
    {
      nodeId: '6',
      parentId: '5',
      role: { value: 'textbox' },
      name: { value: 'Name', sources: [{ attributeValue: { relatedNodes: [{ backendDOMNodeId: 5 }] } }] },
      backendDOMNodeId: 6
    },
    {
      nodeId: '7',
      parentId: '1',
      role: { value: 'group' },
      name: { value: 'Name GETIPPT', sources: [{ attributeValue: { relatedNodes: [{ backendDOMNodeId: 5 }] } }] },
      backendDOMNodeId: 7
    },
    { nodeId: '9', parentId: '1', role: { value: 'StaticText' }, name: { value: 'Text' }, backendDOMNodeId: 9 },
    {
      nodeId: '10',
      parentId: '1',
      role: { value: 'link' },
      name: { value: 'Berichte' },
      ignored: true,
      backendDOMNodeId: 10
    }
  ]

  it('nennt benannte Elemente mit Rolle, ohne Text, Ignoriertes und Namen mit eingebettetem Feld', () => {
    expect(namedCandidates(tree)).toEqual([
      { backendNodeId: 2, role: 'button', name: 'Kunde anlegen' },
      { backendNodeId: 6, role: 'textbox', name: 'Name' }
    ])
  })

  it('nimmt höchstens 200', () => {
    const many: FullAxNode[] = Array.from({ length: 250 }, (_, index) => ({
      nodeId: String(index),
      role: { value: 'button' },
      name: { value: `Knopf ${index}` },
      backendDOMNodeId: index + 1
    }))
    expect(namedCandidates(many)).toHaveLength(200)
  })
})
