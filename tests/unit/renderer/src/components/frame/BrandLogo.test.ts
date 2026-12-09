import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import BrandLogo from '../../../../../../src/renderer/src/components/frame/BrandLogo.vue'

describe('BrandLogo', () => {
  it('ist ein Zeichen ohne Text und für Bildschirmleser verborgen', () => {
    const { wrapper } = mountWithApp(BrandLogo)
    const svg = wrapper.get('svg.brand-logo')
    expect(svg.attributes('aria-hidden')).toBe('true')
    expect(svg.attributes('viewBox')).toBe('0 0 512 512')
    expect(wrapper.text()).toBe('')
  })
})
