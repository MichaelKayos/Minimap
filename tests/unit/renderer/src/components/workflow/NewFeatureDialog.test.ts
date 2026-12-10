import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { CreateResult } from '@src/shared/workflow/model'
import NewFeatureDialog from '@src/renderer/src/components/workflow/NewFeatureDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'

function mountDialog(
  config: { featureSession?: boolean } = {},
  createFeature: () => Promise<CreateResult> = () => Promise.resolve({ kind: 'created', path: '.scratch/beta-aendern' })
) {
  const seeded = seedWorkflow({ config })
  const started = vi.spyOn(useWorkflowBoardStore(seeded.pinia), 'startFeatureSession').mockResolvedValue()
  const opened = vi
    .spyOn(useWorkflowNavigationStore(seeded.pinia), 'openCreatedFeature')
    .mockImplementation(() => undefined)
  const mounted = mountWithApp(NewFeatureDialog, {
    pinia: seeded.pinia,
    api: { workflow: { createFeature } },
    attach: true
  })
  return { ...mounted, ...seeded, started, opened }
}

type Wrapper = ReturnType<typeof mountDialog>['wrapper']
const name = (wrapper: Wrapper) => wrapper.get('input[type="text"]')
const slugInput = (wrapper: Wrapper) => wrapper.findAll('input[type="text"]')[1]!
const submit = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')
const buttonNamed = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text().startsWith(text))

describe('NewFeatureDialog: Eingaben', () => {
  it('zeigt die Vorschau des Pfads und folgt dem Namen (Umlaute ausgeschrieben)', async () => {
    const { wrapper } = mountDialog()
    expect(wrapper.get('#feature-result').text()).toBe('.scratch/…/spec.md · issues/')
    await name(wrapper).setValue('Beta Ändern')
    expect(wrapper.get('#feature-result').text()).toBe('.scratch/beta-aendern/spec.md · issues/')
    expect((slugInput(wrapper).element as HTMLInputElement).value).toBe('beta-aendern')
    wrapper.unmount()
  })

  it('läuft nach dem Ordnernamen von Hand nicht mehr mit dem Namen', async () => {
    const { wrapper } = mountDialog()
    await slugInput(wrapper).setValue('mein-ordner')
    await name(wrapper).setValue('Beta')
    expect(wrapper.get('#feature-result').text()).toBe('.scratch/mein-ordner/spec.md · issues/')
    wrapper.unmount()
  })

  it('meldet ungültige und reservierte Ordnernamen am Feld und sperrt das Anlegen', async () => {
    const { wrapper } = mountDialog()
    await name(wrapper).setValue('Beta')
    await slugInput(wrapper).setValue('Ungültig')
    expect(wrapper.get('#feature-slug-hint').text()).toBe('Der Ordnername ist ungültig.')
    expect(slugInput(wrapper).attributes('aria-invalid')).toBe('true')
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    await slugInput(wrapper).setValue('con')
    expect(wrapper.get('#feature-slug-hint').text()).toBe('Windows reserviert diesen Ordnernamen.')
    await slugInput(wrapper).setValue('gut')
    expect(wrapper.get('#feature-slug-hint').text()).toBe('Kleinbuchstaben, Ziffern und Bindestriche')
    expect(submit(wrapper).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('sperrt das Anlegen ohne Namen', () => {
    const { wrapper } = mountDialog()
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('NewFeatureDialog: Voreinstellung „Gleich eine Session starten“', () => {
  it('folgt der Konfiguration: gesetzt zeigt den Knopf mit der Standard-Vorlage', () => {
    const { wrapper } = mountDialog({ featureSession: true })
    expect((wrapper.get('.toggle input').element as HTMLInputElement).checked).toBe(true)
    expect(submit(wrapper).text()).toMatch(/^Anlegen \+ Feature klären/)
    expect(wrapper.find('button.arrow').exists()).toBe(true)
    expect(wrapper.get('#feature-session-hint').text()).toContain('Erstes Konzept')
    wrapper.unmount()
  })

  it('folgt der Konfiguration: nicht gesetzt zeigt „Feature anlegen“ ohne Pfeil', async () => {
    const { wrapper } = mountDialog({ featureSession: false })
    expect((wrapper.get('.toggle input').element as HTMLInputElement).checked).toBe(false)
    expect(submit(wrapper).text()).toMatch(/^Feature anlegen/)
    expect(wrapper.find('button.arrow').exists()).toBe(false)
    await wrapper.get('.toggle input').setValue(true)
    expect(submit(wrapper).text()).toMatch(/^Anlegen \+ Feature klären/)
    wrapper.unmount()
  })
})

describe('NewFeatureDialog: Anlegen', () => {
  it('legt an, schließt, öffnet das Board und startet die Session mit dem Ticket', async () => {
    const { wrapper, api, started, opened } = mountDialog({}, () =>
      Promise.resolve({
        kind: 'created',
        path: '.scratch/beta-aendern',
        ticket: '.scratch/beta-aendern/issues/01-erstes-konzept.md'
      })
    )
    await name(wrapper).setValue('Beta Ändern')
    await wrapper.get('textarea').setValue(' Etwas ')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.createFeature).toHaveBeenCalledWith({
      slug: 'beta-aendern',
      title: 'Beta Ändern',
      description: 'Etwas',
      complete: false,
      startSession: true
    })
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(opened).toHaveBeenCalledWith('beta-aendern')
    expect(started).toHaveBeenCalledWith({
      title: 'Beta Ändern',
      path: '.scratch/beta-aendern',
      description: 'Etwas',
      ticket: '.scratch/beta-aendern/issues/01-erstes-konzept.md',
      startSession: true,
      choice: undefined
    })
    wrapper.unmount()
  })

  it('startet bei Alt+Klick mit der Vorlage „mit Optionen“', async () => {
    const { wrapper, started } = mountDialog()
    await name(wrapper).setValue('Beta')
    await submit(wrapper).trigger('click', { altKey: true })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(started.mock.calls[0]![0].choice).toMatchObject({ withOptions: true, template: { name: 'Feature klären' } })
    wrapper.unmount()
  })

  it('sagt bei einem vorhandenen Ordner „existiert bereits“ und lässt den Dialog offen', async () => {
    const { wrapper, started } = mountDialog({}, () => Promise.resolve({ kind: 'exists', path: '.scratch/alpha' }))
    await name(wrapper).setValue('Alpha')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain('existiert bereits')
    expect(wrapper.get('.error').attributes('role')).toBe('alert')
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(started).not.toHaveBeenCalled()
    expect(buttonNamed(wrapper, 'Fehlendes ergänzen')).toBeUndefined()
    wrapper.unmount()
  })

  it('bietet nach einem Teilzustand „Fehlendes ergänzen“ an und schickt dann `complete`', async () => {
    const createFeature = vi
      .fn<() => Promise<CreateResult>>()
      .mockResolvedValueOnce({ kind: 'failed', reason: 'no-space', entry: 'spec.md', created: ['spec.md'] })
      .mockResolvedValueOnce({ kind: 'created', path: '.scratch/beta' })
    const { wrapper, api } = mountDialog({}, createFeature)
    await name(wrapper).setValue('Beta')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain('Teilweise angelegt: spec.md')
    await buttonNamed(wrapper, 'Fehlendes ergänzen')!.trigger('click')
    await settle()
    expect(api.workflow.createFeature).toHaveBeenLastCalledWith(expect.objectContaining({ complete: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('zeigt einen Fehler der Anfrage lesbar', async () => {
    const { wrapper } = mountDialog({}, () => Promise.reject(new Error('Verbindung weg')))
    await name(wrapper).setValue('Beta')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain('Verbindung weg')
    wrapper.unmount()
  })
})

describe('NewFeatureDialog: Schließen', () => {
  it('schließt ohne Eingabe gleich', async () => {
    const { wrapper } = mountDialog()
    await buttonNamed(wrapper, 'Abbrechen')!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('fragt mit Eingaben erst nach (Esc, Abbrechen) und verwirft auf „Verwerfen“', async () => {
    const { wrapper } = mountDialog()
    await name(wrapper).setValue('Alpha')
    wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
    await settle()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.get('.discard-question').text()).toBe('Änderungen verwerfen?')
    expect(document.activeElement?.textContent).toBe('Weiter bearbeiten')
    await buttonNamed(wrapper, 'Weiter bearbeiten')!.trigger('click')
    expect(wrapper.find('.discard-question').exists()).toBe(false)
    await buttonNamed(wrapper, 'Abbrechen')!.trigger('click')
    await buttonNamed(wrapper, 'Verwerfen')!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
