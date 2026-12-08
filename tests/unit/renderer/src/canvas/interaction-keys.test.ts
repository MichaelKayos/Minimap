import { describe, expect, it } from 'vitest'
import { doubleClickAddsText, isTypingTarget, keyBelongsHere } from '../../../../../src/renderer/src/canvas/interaction'

describe('isTypingTarget', () => {
  it('erkennt Eingabefelder und bearbeitbare Elemente', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) expect(isTypingTarget({ tagName: tag })).toBe(true)
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget({})).toBe(false)
  })
})

describe('keyBelongsHere', () => {
  const scope = document.createElement('div')
  const inside = scope.appendChild(document.createElement('button'))
  const outside = document.createElement('button')
  it('gehört der Hälfte, wenn der Fokus in ihr liegt oder auf dem body', () => {
    expect(keyBelongsHere(inside, document.body, scope)).toBe(true)
    expect(keyBelongsHere(document.body, document.body, scope)).toBe(true)
  })
  it('gehört anderen, wenn der Fokus woanders liegt oder das Ziel kein Knoten ist', () => {
    expect(keyBelongsHere(outside, document.body, scope)).toBe(false)
    expect(keyBelongsHere(window, document.body, scope)).toBe(false)
    expect(keyBelongsHere(null, document.body, scope)).toBe(false)
  })
})

describe('doubleClickAddsText', () => {
  const flow = document.createElement('div')
  flow.className = 'vue-flow'
  const pane = flow.appendChild(document.createElement('div'))
  const node = flow.appendChild(document.createElement('div'))
  node.className = 'vue-flow__node'
  const inner = node.appendChild(document.createElement('span'))
  const bars = flow.appendChild(document.createElement('div'))
  bars.className = 'canvas-bars'
  const barButton = bars.appendChild(document.createElement('button'))
  const stray = document.createElement('div')

  it('legt auf der leeren Fläche einen Textknoten an', () => {
    expect(doubleClickAddsText(true, pane)).toBe(true)
  })
  it('legt nichts an auf Knoten (auch innen), Leisten, außerhalb von Vue Flow oder wenn nicht bearbeitbar', () => {
    expect(doubleClickAddsText(true, node)).toBe(false)
    expect(doubleClickAddsText(true, inner)).toBe(false)
    expect(doubleClickAddsText(true, barButton)).toBe(false)
    expect(doubleClickAddsText(true, stray)).toBe(false)
    expect(doubleClickAddsText(false, pane)).toBe(false)
    expect(doubleClickAddsText(true, null)).toBe(false)
    expect(doubleClickAddsText(true, window)).toBe(false)
  })
})
