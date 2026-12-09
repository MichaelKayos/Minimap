import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import LoadingNotice from '../../../../../../src/renderer/src/components/frame/LoadingNotice.vue'

describe('LoadingNotice', () => {
  it('meldet den Text als Status, den Zeiger nur zum Schein', () => {
    const { wrapper } = mountWithApp(LoadingNotice, { props: { label: 'Datei wird gelesen …' } })
    const notice = wrapper.get('[role="status"]')
    expect(notice.text()).toBe('Datei wird gelesen …')
    expect(notice.get('.indicator').attributes('aria-hidden')).toBe('true')
  })
})
