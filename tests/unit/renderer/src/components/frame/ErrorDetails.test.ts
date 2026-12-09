import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import ErrorDetails from '../../../../../../src/renderer/src/components/frame/ErrorDetails.vue'

describe('ErrorDetails', () => {
  it('zeigt den ganzen Text hinter „Details“', () => {
    const { wrapper } = mountWithApp(ErrorDetails, {
      props: { error: { text: 'kurz', details: 'kurz\nlang dahinter' } }
    })
    expect(wrapper.get('summary').text()).toBe('Details')
    expect(wrapper.get('pre').text()).toBe('kurz\nlang dahinter')
  })

  it('zeigt nichts, wenn der Satz davor schon alles sagt oder es keinen Fehler gibt', () => {
    expect(
      mountWithApp(ErrorDetails, { props: { error: { text: 'kurz', details: undefined } } })
        .wrapper.find('details')
        .exists()
    ).toBe(false)
    expect(
      mountWithApp(ErrorDetails, { props: { error: undefined } })
        .wrapper.find('details')
        .exists()
    ).toBe(false)
  })

  it('beschriftet auf Englisch mit „Details“ der englischen Texte', () => {
    const { wrapper } = mountWithApp(ErrorDetails, { language: 'en', props: { error: { text: 'x', details: 'x\ny' } } })
    expect(wrapper.get('summary').text()).toBe('Details')
  })
})
