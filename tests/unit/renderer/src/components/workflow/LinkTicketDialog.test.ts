import { describe, expect, it, vi } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import LinkTicketDialog from '@src/renderer/src/components/workflow/LinkTicketDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'

const t = (featureId: string, number: string, fields: Parameters<typeof ticket>[0] = {}) =>
  ticket({
    feature: featureId,
    number,
    path: `.scratch/${featureId}/issues/${number}-x.md`,
    title: `Titel ${number}`,
    ...fields
  })

function mountDialog(
  tickets = [
    t('alpha', '02'),
    t('alpha', '01', { sessions: ['s-1'] }),
    t('beta', '01', { status: 'needs-triage' }),
    t('alpha', '03', { status: 'resolved' })
  ]
) {
  const seeded = seedWorkflow({
    snapshot: { features: [feature({ id: 'alpha', title: 'Alpha' }), feature({ id: 'beta', title: 'Beta' })], tickets }
  })
  const link = vi.spyOn(useWorkflowWritesStore(seeded.pinia), 'linkSession').mockResolvedValue(true)
  const mounted = mountWithApp(LinkTicketDialog, { props: { sessionId: 's-1' }, pinia: seeded.pinia, attach: true })
  return { ...mounted, ...seeded, link }
}

const picks = (wrapper: ReturnType<typeof mountDialog>['wrapper']) =>
  wrapper.findAll('button.pick').map((b) => b.text())

describe('LinkTicketDialog', () => {
  it('zeigt die offenen Tickets nach Feature gruppiert, ohne die der Session und ohne geschlossene', () => {
    const { wrapper } = mountDialog()
    expect(wrapper.get('h1').text()).toBe('Mit Ticket verknüpfen')
    expect(wrapper.findAll('section.group h2').map((h) => h.text())).toEqual(['Alpha', 'Beta'])
    expect(picks(wrapper)).toHaveLength(2)
    expect(picks(wrapper)[0]).toContain('#02')
    expect(picks(wrapper)[0]).toContain('Titel 02')
    expect(picks(wrapper)[1]).toContain('#01')
    wrapper.unmount()
  })

  it('filtert nach Nummer und Titel und sagt, wenn nichts passt', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('input.filter').setValue('titel 02')
    expect(picks(wrapper)).toHaveLength(1)
    await wrapper.get('input.filter').setValue('xyz')
    expect(wrapper.get('.empty').text()).toBe('Kein Ticket passt zu „xyz“.')
    wrapper.unmount()
  })

  it('sagt ohne offene Tickets „keine“ und zeigt keinen Filter', () => {
    const { wrapper } = mountDialog([t('alpha', '01', { status: 'resolved' })])
    expect(wrapper.find('input.filter').exists()).toBe(false)
    expect(wrapper.get('.empty').text()).toBeTruthy()
    wrapper.unmount()
  })

  it('verknüpft mit einem Klick und schließt', async () => {
    const { wrapper, link } = mountDialog()
    await wrapper.findAll('button.pick')[1]!.trigger('click')
    await settle()
    expect(link).toHaveBeenCalledWith('.scratch/beta/issues/01-x.md', 's-1')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('nimmt mit Enter im Filter den ersten Treffer (Abschicken des Formulars)', async () => {
    const { wrapper, link } = mountDialog()
    await wrapper.get('input.filter').setValue('beta')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(link).toHaveBeenCalledWith('.scratch/beta/issues/01-x.md', 's-1')
    wrapper.unmount()
  })

  it('schließt auch, wenn das Verknüpfen nicht gelingt (der Store meldet es am Ticket)', async () => {
    const { wrapper, link } = mountDialog()
    link.mockResolvedValue(false)
    await wrapper.findAll('button.pick')[0]!.trigger('click')
    await settle()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('schließt mit „Abbrechen“', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('button.quiet:not(.close)').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
