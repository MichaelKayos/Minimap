import { afterEach, describe, expect, it } from 'vitest'
import { activePaneElement } from '@src/renderer/src/frame/pane-element'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('activePaneElement', () => {
  it('findet das Feld und darin Terminal oder Vorschau', () => {
    const element = document.createElement('div')
    element.setAttribute('data-pane', 'p7')
    element.innerHTML = '<div class="file-preview"><div class="body" tabindex="0"></div></div>'
    document.body.append(element)
    expect(activePaneElement('p7')).toBe(element)
    expect(activePaneElement('p7', true)).toBe(element.querySelector('.body'))
    expect(activePaneElement(undefined)).toBeUndefined()
  })
})
