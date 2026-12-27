import { describe, expect, it } from 'vitest'
import { templateFile } from './test-support'
import { afterDelay, itemNamed, mountTab, named, prompt, settle, useSaveDelayTimers } from './templates-tab.testutil'

// Abschnitt „Workflow › Vorlagen“ der Einstellungen (app-rahmen/90): Speichern ohne Knopf.
useSaveDelayTimers()

describe('ConfigTemplatesTab: sofort speichern (app-rahmen/90, Entscheidung 4)', () => {
  const eigene = [{ ...templateFile('a', { name: 'A', entries: ['ticket'], prompt: 'A' }), hash: 'a1' }]

  it('eine geänderte Vorlage aus einer Datei schreibt nach der Frist in ihre Datei, still', async () => {
    const { wrapper, api, files, notice } = mountTab(eigene)
    await prompt(wrapper).setValue('A neu')
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    await afterDelay()
    expect(api.workflow.saveTemplate).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', hash: 'a1' }))
    expect(files.get('repo:a')!.prompt).toBe('A neu')
    expect(notice).not.toHaveBeenCalled()
    expect(wrapper.find('.saved-note').exists()).toBe(false)
    wrapper.unmount()
  })

  it('wer den Abschnitt vor der Frist verlässt, schreibt sofort', async () => {
    const { wrapper, files } = mountTab(eigene)
    await prompt(wrapper).setValue('A beim Gehen')
    wrapper.unmount()
    await settle()
    expect(files.get('repo:a')!.prompt).toBe('A beim Gehen')
  })

  it('eine geänderte eingebaute Vorlage wird zur eigenen Datei, sobald es schon Dateien gibt ohne Frage', async () => {
    const { wrapper, files } = mountTab(eigene)
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Grilling, aber gründlich')
    await afterDelay()
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(false)
    const own = [...files.values()].find(({ name }) => name === 'Grilling')!
    expect(own).toMatchObject({ origin: 'local', prompt: 'Grilling, aber gründlich' })
    // Nur sie: die übrigen Vorgaben bleiben eingebaut.
    expect(files.size).toBe(2)
    wrapper.unmount()
  })

  it('die erste eingebaute als Datei fragt nach den übrigen Vorgaben; eine Eingabe lässt die Frage stehen', async () => {
    const { wrapper, api } = mountTab()
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Grilling, aber gründlich')
    await afterDelay()
    expect(wrapper.get('#templates-seed-ask').text()).toContain('Das ist die erste Vorlage als Datei.')
    await prompt(wrapper).setValue('Grilling, aber sehr gründlich')
    await afterDelay()
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(true)
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    await named(wrapper, 'Nein, nur diese Vorlage')!.trigger('click')
    await settle()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect(api.workflow.saveTemplate.mock.calls[0]![0].template.prompt).toBe('Grilling, aber sehr gründlich')
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('verlässt man den Abschnitt, solange die Frage offen ist, speichert es nur diese Vorlage (Entscheidung 18)', async () => {
    const { wrapper, api, files } = mountTab()
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Grilling, aber gründlich')
    await afterDelay()
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(true)
    wrapper.unmount()
    await settle()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect([...files.values()].find(({ prompt: text }) => text === 'Grilling, aber gründlich')).toBeDefined()
    // „Nein, nur diese Vorlage“: Die übrigen Vorgaben legt nur an, wer es ausdrücklich wählt.
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
  })

  it('verlässt man den Abschnitt vor der Frist bei der ersten Datei, fragt niemand mehr: auch dann nur diese Vorlage', async () => {
    const { wrapper, api } = mountTab()
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Grilling, sofort')
    wrapper.unmount()
    await settle()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
  })

  it('nach „Abbrechen“ speichert das Verlassen nichts und legt keine Vorgaben an (Entscheidung 18)', async () => {
    const { wrapper, api } = mountTab()
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Grilling, aber gründlich')
    await afterDelay()
    await named(wrapper, 'Abbrechen')!.trigger('click')
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(false)
    await prompt(wrapper).setValue('Grilling, doch anders')
    wrapper.unmount()
    await settle()
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
  })

  it('was während des Schreibens getippt wird, bleibt und schreibt danach', async () => {
    const { wrapper, api, files } = mountTab(eigene)
    let release: () => void = () => undefined
    const original = api.workflow.saveTemplate.getMockImplementation()!
    api.workflow.saveTemplate.mockImplementationOnce(
      (input) => new Promise((resolve) => (release = () => resolve(original(input))))
    )
    await prompt(wrapper).setValue('Erst')
    await afterDelay()
    await prompt(wrapper).setValue('Dann')
    await afterDelay()
    release()
    await settle()
    await afterDelay()
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Dann')
    expect(files.get('repo:a')!.prompt).toBe('Dann')
    expect(wrapper.find('.note[role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('was nach der Antwort auf die Frage getippt wird, während sie noch schreibt, schreibt danach', async () => {
    const { wrapper, api, files } = mountTab()
    let release: () => void = () => undefined
    const original = api.workflow.saveTemplate.getMockImplementation()!
    api.workflow.saveTemplate.mockImplementationOnce(
      (input) => new Promise((resolve) => (release = () => resolve(original(input))))
    )
    await itemNamed(wrapper, 'Grilling').trigger('click')
    await prompt(wrapper).setValue('Erst')
    await afterDelay()
    await named(wrapper, 'Nein, nur diese Vorlage')!.trigger('click')
    await prompt(wrapper).setValue('Dann')
    await afterDelay()
    release()
    await settle()
    await afterDelay()
    expect([...files.values()].map(({ prompt: text }) => text)).toEqual(['Dann'])
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
