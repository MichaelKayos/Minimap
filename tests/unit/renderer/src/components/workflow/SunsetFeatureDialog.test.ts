import { describe, expect, it, vi } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import SunsetFeatureDialog from '@src/renderer/src/components/workflow/SunsetFeatureDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'

function mountDialog(open = 2, result: { ok: boolean; message?: string } = { ok: true }) {
  const tickets = [
    ...Array.from({ length: open }, (_, index) =>
      ticket({
        number: String(index + 1).padStart(2, '0'),
        path: `.scratch/alpha/issues/${index + 1}.md`,
        title: `Offen ${index + 1}`
      })
    ),
    ticket({ number: '99', path: '.scratch/alpha/issues/99.md', status: 'resolved' })
  ]
  const seeded = seedWorkflow({
    featureId: 'alpha',
    snapshot: { features: [feature({ id: 'alpha', path: '.scratch/alpha' })], tickets }
  })
  const setSunset = vi.spyOn(useWorkflowWritesStore(seeded.pinia), 'setSunset').mockResolvedValue(result)
  const mounted = mountWithApp(SunsetFeatureDialog, { pinia: seeded.pinia, attach: true })
  return { ...mounted, ...seeded, setSunset }
}

describe('SunsetFeatureDialog', () => {
  it('zeigt Ordner und die offenen Tickets, geschlossene nicht', () => {
    const { wrapper } = mountDialog(2)
    expect(wrapper.get('h1').text()).toBe('Feature einstellen')
    expect(wrapper.get('.path').text()).toBe('.scratch/alpha/')
    expect(wrapper.findAll('.affected li').map((li) => li.text())).toEqual(['#01 Offen 1', '#02 Offen 2'])
    expect(wrapper.get('button[type="submit"]').classes()).toContain('danger')
    wrapper.unmount()
  })

  it('kürzt die Liste auf fünf und nennt den Rest', () => {
    const { wrapper } = mountDialog(7)
    expect(wrapper.findAll('.affected li:not(.more)')).toHaveLength(5)
    expect(wrapper.get('.affected .more').text()).toBe('+2 weitere')
    wrapper.unmount()
  })

  it('macht den Knopf ohne offene Tickets nicht rot: Einstellen ist dann ganz umkehrbar', () => {
    const { wrapper } = mountDialog(0)
    expect(wrapper.find('.affected').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').classes()).not.toContain('danger')
    wrapper.unmount()
  })

  it('stellt mit dem Grund ein und schließt, ohne zurück in „Bearbeiten“ zu gehen', async () => {
    const { wrapper, setSunset } = mountDialog()
    await wrapper.get('textarea').setValue('Nicht mehr nötig')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(setSunset).toHaveBeenCalledWith('alpha', 'Nicht mehr nötig')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.get('dialog').element.dispatchEvent(new Event('close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useWorkflowDialogsStore().current?.kind === 'edit-feature').toBe(false)
    wrapper.unmount()
  })

  it('zeigt einen Fehler mit „Erneut versuchen“ und bleibt offen', async () => {
    const { wrapper, setSunset } = mountDialog(2, { ok: false, message: 'Platte voll' })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toBe('Platte voll')
    expect(wrapper.emitted('close')).toBeUndefined()
    setSunset.mockResolvedValue({ ok: true })
    await wrapper.get('.error-row button').trigger('click')
    await settle()
    expect(setSunset).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('führt mit „Abbrechen“ zurück zu „Feature bearbeiten“', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('button.quiet:not(.close)').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useWorkflowDialogsStore().current?.kind === 'edit-feature').toBe(true)
    wrapper.unmount()
  })
})
