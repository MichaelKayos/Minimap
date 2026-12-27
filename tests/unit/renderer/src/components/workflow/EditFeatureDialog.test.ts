import { describe, expect, it, vi } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Feature, FeatureEditResult } from '@src/shared/workflow/model'
import EditFeatureDialog from '@src/renderer/src/components/workflow/EditFeatureDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'

function mountDialog(
  fields: Partial<Feature> = {},
  editFeature: () => Promise<FeatureEditResult> = () => Promise.resolve({ kind: 'saved' })
) {
  const seeded = seedWorkflow({
    featureId: 'alpha',
    snapshot: {
      features: [
        feature({
          id: 'alpha',
          title: 'Alpha',
          description: 'Erstes Feature.',
          path: '.scratch/alpha',
          sessions: [],
          specHash: 'h1',
          ...fields
        })
      ],
      tickets: [ticket()]
    }
  })
  const notify = vi.spyOn(useWorkflowNoticesStore(seeded.pinia), 'notifyBoard').mockImplementation(() => undefined)
  const mounted = mountWithApp(EditFeatureDialog, {
    pinia: seeded.pinia,
    api: { workflow: { editFeature } },
    attach: true
  })
  return { ...mounted, ...seeded, notify }
}

type Wrapper = ReturnType<typeof mountDialog>['wrapper']
const save = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')
const name = (wrapper: Wrapper) => wrapper.get('input[type="text"]')

describe('EditFeatureDialog', () => {
  it('zeigt Name, Beschreibung und Ordner des Features; ohne Änderung ist Speichern gesperrt', () => {
    const { wrapper } = mountDialog()
    expect((name(wrapper).element as HTMLInputElement).value).toBe('Alpha')
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Erstes Feature.')
    expect(wrapper.get('.path').text()).toBe('.scratch/alpha/')
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    expect(save(wrapper).attributes('title')).toBe('Nichts geändert.')
    wrapper.unmount()
  })

  it('speichert Name und Beschreibung mit dem gelesenen Stand der spec.md, meldet und schließt', async () => {
    const { wrapper, api, notify } = mountDialog()
    await name(wrapper).setValue(' Alpha neu ')
    expect(save(wrapper).attributes('disabled')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha neu',
      description: 'Erstes Feature.'
    })
    expect(notify).toHaveBeenCalledWith('Feature gespeichert.')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('sperrt Speichern ohne Namen', async () => {
    const { wrapper } = mountDialog()
    await name(wrapper).setValue('  ')
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it.each([
    [{ kind: 'changed' }, 'spec.md hat sich inzwischen geändert'],
    [{ kind: 'refused', reason: 'gone' }, 'Dieses Feature gibt es nicht mehr.'],
    [{ kind: 'refused', reason: 'outside' }, 'Der Feature-Ordner liegt nicht im Ticket-Ordner.'],
    [
      { kind: 'failed', reason: 'no-space', entry: '.scratch/alpha/spec.md' },
      '.scratch/alpha/spec.md: Es ist kein Speicherplatz mehr frei.'
    ]
  ] as [FeatureEditResult, string][])('zeigt für %j eine Meldung und bleibt offen', async (result, text) => {
    const { wrapper } = mountDialog({}, () => Promise.resolve(result))
    await name(wrapper).setValue('Anders')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain(text)
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })

  it('zeigt einen geworfenen Fehler lesbar', async () => {
    const { wrapper } = mountDialog({}, () => Promise.reject(new Error('Verbindung weg')))
    await name(wrapper).setValue('Anders')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain('Verbindung weg')
    wrapper.unmount()
  })

  it('öffnet „Feature einstellen“ erst ohne ungespeicherte Eingaben', async () => {
    const { wrapper } = mountDialog()
    const sunset = wrapper.get('button.side-action')
    await name(wrapper).setValue('Anders')
    expect(sunset.attributes('disabled')).toBeDefined()
    expect(sunset.attributes('title')).toBe('Erst speichern oder verwerfen')
    await name(wrapper).setValue('Alpha')
    expect(sunset.attributes('disabled')).toBeUndefined()
    await sunset.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(useWorkflowDialogsStore().current?.kind === 'sunset').toBe(true)
    wrapper.unmount()
  })

  it('zeigt bei einem eingestellten Feature Grund und „Wiederbeleben“ statt „Einstellen“', async () => {
    const { wrapper } = mountDialog({ sunset: true, sunsetReason: 'Nicht mehr nötig' })
    expect(wrapper.find('button.side-action').exists()).toBe(false)
    expect(wrapper.get('.revive .state').text()).toBe('Eingestellt. Grund: Nicht mehr nötig')
    const revive = vi.spyOn(useWorkflowWritesStore(), 'revive').mockResolvedValue({ ok: true })
    await wrapper.get('.revive-action button').trigger('click')
    await settle()
    expect(revive).toHaveBeenCalledWith('alpha', { restoreTickets: false })
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('stellt Tickets nur wieder her, wenn es welche gibt und der Haken steht', async () => {
    const { wrapper, workflow } = mountDialog({ sunset: true })
    const revive = vi.spyOn(useWorkflowWritesStore(), 'revive').mockResolvedValue({ ok: false, message: 'Platte voll' })
    workflow.snapshot = {
      ...workflow.snapshot!,
      tickets: [
        ticket({ status: 'wontfix', sunsetFrom: 'ready-for-agent' }),
        ticket({ number: '02', path: 'x/02.md', status: 'wontfix', sunsetFrom: 'claimed' })
      ]
    }
    await settle()
    const box = wrapper.get('.revive .toggle input')
    expect((box.element as HTMLInputElement).checked).toBe(true)
    await wrapper.get('.revive-action button').trigger('click')
    await settle()
    expect(revive).toHaveBeenLastCalledWith('alpha', { restoreTickets: true })
    expect(wrapper.get('.revive .error').text()).toBe('Platte voll')
    expect(wrapper.emitted('close')).toBeUndefined()
    await box.setValue(false)
    await wrapper.get('.revive-action button').trigger('click')
    await settle()
    expect(revive).toHaveBeenLastCalledWith('alpha', { restoreTickets: false })
    wrapper.unmount()
  })
})

describe('EditFeatureDialog: Schalter „Autopilot“ (workflow-board/62)', () => {
  const autopilot = (wrapper: Wrapper) => wrapper.get<HTMLInputElement>('[data-field="autopilot"] input')

  it('steht vor „Ordner“ mit dem gespeicherten Wert', () => {
    const { wrapper } = mountDialog({ autopilot: true })
    expect(autopilot(wrapper).element.checked).toBe(true)
    const field = wrapper.get('[data-field="autopilot"]')
    expect(field.text()).toBe('Autopilot')
    const next = field.element.nextElementSibling
    expect(next?.getAttribute('data-field')).toBe('fastlane')
    expect(next?.nextElementSibling?.querySelector('.path')).not.toBeNull()
  })

  it('zählt als Änderung: Speichern geht, wenn er die einzige ist, und schreibt nur ihn dazu', async () => {
    const { wrapper, api } = mountDialog()
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    await autopilot(wrapper).setValue(true)
    expect(save(wrapper).attributes('disabled')).toBeUndefined()
    await autopilot(wrapper).setValue(false)
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    await autopilot(wrapper).setValue(true)
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha',
      description: 'Erstes Feature.',
      autopilot: true
    })
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('bleibt unverändert, wenn nach dem Öffnen ein Stand mit anderer Markierung kommt; Speichern schreibt sie nicht', async () => {
    const { wrapper, api, workflow } = mountDialog()
    workflow.snapshot = { ...workflow.snapshot!, features: [{ ...workflow.snapshot!.features[0]!, autopilot: true }] }
    await settle()
    expect(autopilot(wrapper).element.checked).toBe(false)
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    await name(wrapper).setValue('Alpha neu')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha neu',
      description: 'Erstes Feature.'
    })
  })

  it('beginnt mit dem Wert, den der Schalter gerade schreibt', () => {
    const seeded = seedWorkflow({
      featureId: 'alpha',
      snapshot: { features: [feature({ id: 'alpha', path: '.scratch/alpha', specHash: 'h1' })], tickets: [ticket()] }
    })
    // Das Schreiben geht erst nach dem Einhängen hinaus und kommt nicht zurück.
    void seeded.workflow.autopilotWork.switchFeatures(['alpha'], true)
    const { wrapper } = mountWithApp(EditFeatureDialog, {
      pinia: seeded.pinia,
      api: { workflow: { setFeatureAutopilot: () => new Promise(() => undefined) } },
      attach: true
    })
    expect(autopilot(wrapper).element.checked).toBe(true)
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('fehlt bei einem eingestellten Feature', () => {
    const { wrapper } = mountDialog({ sunset: true })
    expect(wrapper.find('[data-field="autopilot"]').exists()).toBe(false)
  })
})

describe('EditFeatureDialog: „Fastlane“ (workflows/87)', () => {
  const fastlane = (wrapper: Wrapper) => wrapper.get<HTMLInputElement>('[data-field="fastlane"] input')

  it('zeigt den gespeicherten Wert und schreibt nur die geänderte Markierung', async () => {
    const { wrapper, api } = mountDialog({ autopilot: true, fastlane: true })
    expect(fastlane(wrapper).element.checked).toBe(true)
    expect(wrapper.get('[data-field="fastlane"]').text()).toBe('Fastlane')
    await fastlane(wrapper).setValue(false)
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.editFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha',
      description: 'Erstes Feature.',
      fastlane: false
    })
  })

  it('fehlt bei einem eingestellten Feature', () => {
    const { wrapper } = mountDialog({ sunset: true })
    expect(wrapper.find('[data-field="fastlane"]').exists()).toBe(false)
  })
})
