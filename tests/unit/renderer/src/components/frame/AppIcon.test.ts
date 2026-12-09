import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import AppIcon from '../../../../../../src/renderer/src/components/frame/AppIcon.vue'

describe('AppIcon', () => {
  it('zeichnet das Symbol mit seinem Pfad und versteckt es vor Bildschirmlesern', () => {
    const { wrapper } = mountWithApp(AppIcon, { props: { name: 'plus' } })
    const svg = wrapper.get('svg.ui-icon')
    expect(svg.attributes('aria-hidden')).toBe('true')
    expect(svg.attributes('viewBox')).toBe('0 0 20 20')
    expect(svg.get('path').attributes('d')).toBe('M10 4v12M4 10h12')
  })

  it('zeichnet je Name einen anderen Pfad', () => {
    const d = (name: 'folder' | 'close' | 'right') =>
      mountWithApp(AppIcon, { props: { name } }).wrapper.get('path').attributes('d')
    expect(new Set([d('folder'), d('close'), d('right')]).size).toBe(3)
  })
})
