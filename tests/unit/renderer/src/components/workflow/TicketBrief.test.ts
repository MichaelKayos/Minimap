import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import TicketBrief from '../../../../../../src/renderer/src/components/workflow/TicketBrief.vue'
import { ticket } from './workflow-fixture'

const TicketImageView = {
  name: 'TicketImageView',
  props: ['ticketPath', 'src', 'alt', 'index'],
  template: '<img class="stub" :alt="alt" />'
}

describe('TicketBrief', () => {
  it('eine Aufgabe: „Auftrag“ mit der Beschreibung', () => {
    const { wrapper } = mountWithApp(TicketBrief, {
      props: { ticket: ticket('02', { description: 'Neu aus dem Board.' }) }
    })
    expect(wrapper.get('h3#ticket-brief').text()).toBe('Auftrag')
    expect(wrapper.get('.text').text()).toBe('Neu aus dem Board.')
  })

  it('ein Bug: die Abschnitte statt der Beschreibung, Bilder unter dem Text, Schritte als Liste', () => {
    const bug = ticket('04', {
      type: 'bug',
      description: 'Der Knopf ist verrutscht.',
      sections: [
        {
          heading: 'Was passiert',
          body: 'Der Knopf ist verrutscht.\n\n![Screenshot 1](assets/04-a-1.png)\n![Screenshot 2](assets/04-a-2.png)'
        },
        { heading: 'Schritte zum Nachstellen', body: '1. Öffnen\n2. Klicken' }
      ]
    })
    const { wrapper } = mountWithApp(TicketBrief, { props: { ticket: bug }, stubs: { TicketImageView } })
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Was passiert', 'Schritte zum Nachstellen'])
    expect(wrapper.get('h3').attributes('id')).toBe('ticket-brief')
    expect(wrapper.text()).not.toContain('![Screenshot')
    const images = wrapper.findAllComponents(TicketImageView)
    expect(
      images.map((one) => [one.props('src'), one.props('alt'), one.props('index'), one.props('ticketPath')])
    ).toEqual([
      ['assets/04-a-1.png', 'Screenshot 1', 1, '.scratch/alpha/issues/04-t.md'],
      ['assets/04-a-2.png', 'Screenshot 2', 2, '.scratch/alpha/issues/04-t.md']
    ])
    expect(wrapper.findAll('ol.steps li').map((li) => li.text())).toEqual(['Öffnen', 'Klicken'])
  })

  it('ohne Text nichts', () => {
    const { wrapper } = mountWithApp(TicketBrief, { props: { ticket: ticket('02') } })
    expect(wrapper.find('section').exists()).toBe(false)
  })
})
