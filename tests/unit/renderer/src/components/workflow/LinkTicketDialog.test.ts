import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { feature, session, ticket } from '@tests/unit/builders'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { mountWithApp } from '@tests/unit/mount'
import LinkTicketDialog from '@src/renderer/src/components/workflow/LinkTicketDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { sid } from '@tests/fakes/session-id'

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
  ],
  features = [feature({ id: 'alpha', title: 'Alpha' }), feature({ id: 'beta', title: 'Beta' })]
) {
  const seeded = seedWorkflow({ snapshot: { features, tickets } })
  const writes = useWorkflowWritesStore(seeded.pinia)
  const relink = vi.spyOn(writes, 'relinkSession').mockResolvedValue(true)
  const mounted = mountWithApp(LinkTicketDialog, {
    props: { sessionId: sid('s-1') },
    pinia: seeded.pinia,
    attach: true
  })
  return { ...mounted, ...seeded, relink }
}

const picks = (wrapper: ReturnType<typeof mountDialog>['wrapper']) =>
  wrapper.findAll('button.pick').map((b) => b.text())

describe('LinkTicketDialog', () => {
  it('zeigt je Feature das Feature selbst und die offenen Tickets, ohne die der Session und ohne geschlossene', () => {
    const { wrapper } = mountDialog()
    expect(wrapper.get('h1').text()).toBe('Verknüpfung ändern')
    expect(wrapper.get('.current').text()).toBe('Jetzt: Alpha #01')
    expect(wrapper.findAll('section.group h2').map((h) => h.text())).toEqual(['Alpha', 'Beta'])
    expect(picks(wrapper)).toHaveLength(4)
    expect(picks(wrapper)[0]).toBe('Feature selbst')
    expect(wrapper.findAll('button.pick')[0]!.attributes('aria-label')).toBe('Mit Feature Alpha verknüpfen')
    expect(picks(wrapper)[1]).toContain('#02')
    expect(picks(wrapper)[1]).toContain('Titel 02')
    expect(picks(wrapper)[2]).toBe('Feature selbst')
    expect(picks(wrapper)[3]).toContain('#01')
    wrapper.unmount()
  })

  it('verknüpft mit dem Feature selbst (sessions/54)', async () => {
    const { wrapper, relink } = mountDialog()
    await wrapper.findAll('button.pick')[2]!.trigger('click')
    await settle()
    expect(relink).toHaveBeenCalledWith('s-1', { feature: 'beta' })
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('filtert nach Nummer und Titel und sagt, wenn nichts passt', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('input.filter').setValue('titel 02')
    expect(picks(wrapper)).toHaveLength(1)
    await wrapper.get('input.filter').setValue('xyz')
    expect(wrapper.get('.empty').text()).toBe('Nichts passt zu „xyz“.')
    wrapper.unmount()
  })

  it('bietet ohne offene Tickets die Features selbst an', () => {
    const { wrapper } = mountDialog([t('alpha', '01', { status: 'resolved' })])
    expect(picks(wrapper)).toEqual(['Feature selbst', 'Feature selbst'])
    wrapper.unmount()
  })

  it('sagt ohne laufendes Feature „keines“ und zeigt keinen Filter', () => {
    const { wrapper } = mountDialog([], [feature({ id: 'alt', title: 'Alt', sunset: true })])
    expect(wrapper.find('input.filter').exists()).toBe(false)
    expect(wrapper.get('.empty').text()).toBe('Kein laufendes Feature in diesem Ordner.')
    wrapper.unmount()
  })

  it('verknüpft mit einem Klick und schließt', async () => {
    const { wrapper, relink } = mountDialog()
    await wrapper.findAll('button.pick')[3]!.trigger('click')
    await settle()
    expect(relink).toHaveBeenCalledWith('s-1', { path: '.scratch/beta/issues/01-x.md' })
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('nimmt mit Enter im Filter den ersten Treffer (Abschicken des Formulars)', async () => {
    const { wrapper, relink } = mountDialog()
    await wrapper.get('input.filter').setValue('beta')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(relink).toHaveBeenCalledWith('s-1', { feature: 'beta' })
    await wrapper.get('input.filter').setValue('#01')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(relink).toHaveBeenCalledWith('s-1', { path: '.scratch/beta/issues/01-x.md' })
    wrapper.unmount()
  })

  it('schließt auch, wenn das Verknüpfen nicht gelingt (der Store meldet es am Ticket)', async () => {
    const { wrapper, relink } = mountDialog()
    relink.mockResolvedValue(false)
    await wrapper.findAll('button.pick')[1]!.trigger('click')
    await settle()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('schließt mit „Abbrechen“', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('button.quiet:not(.close):not(.unlink)').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('hängt sie unter einer früheren ID, gilt sie trotzdem als verknüpft (sessions/55)', () => {
    const { wrapper, pinia } = mountDialog([t('alpha', '02', { sessions: ['alt'] })])
    useSessionsStore(pinia).sessions = [session({ id: 's-1', replaces: ['alt'] })]
    return nextTick().then(() => {
      expect(wrapper.get('.current').text()).toBe('Jetzt: Alpha #02')
      expect(wrapper.find('button.unlink').exists()).toBe(true)
      wrapper.unmount()
    })
  })

  it('noch nicht verknüpft: alter Titel, kein „Jetzt“, kein Lösen (sessions/55)', () => {
    const { wrapper } = mountDialog([t('alpha', '02')])
    expect(wrapper.get('h1').text()).toBe('Mit Ticket oder Feature verknüpfen')
    expect(wrapper.find('.current').exists()).toBe(false)
    expect(wrapper.find('button.unlink').exists()).toBe(false)
    wrapper.unmount()
  })

  it('hängt sie am Feature: nennt das Feature; „Verknüpfung lösen“ löst und schließt (sessions/55)', async () => {
    const { wrapper, relink } = mountDialog(
      [t('alpha', '02')],
      [feature({ id: 'alpha', title: 'Alpha', sessions: ['s-1'] }), feature({ id: 'beta', title: 'Beta' })]
    )
    expect(wrapper.get('.current').text()).toBe('Jetzt: Alpha')
    await wrapper.get('button.unlink').trigger('click')
    await settle()
    expect(relink).toHaveBeenCalledWith('s-1', undefined)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
