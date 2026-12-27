import { describe, expect, it } from 'vitest'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { templateFile } from './test-support'

import {
  afterDelay,
  entryRow,
  field,
  itemNamed,
  items,
  mountTab,
  named,
  prompt,
  settle,
  startNewTemplate,
  useSaveDelayTimers
} from './templates-tab.testutil'

// Abschnitt „Workflow › Vorlagen“ der Einstellungen (app-rahmen/90): gespeichert wird still nach der Frist.
useSaveDelayTimers()

describe('ConfigTemplatesTab: Liste', () => {
  it('zeigt ohne Dateien die Vorgaben und „Vorlagen anlegen …“, ohne „Löschen“, und nennt Dateien, die nicht taugen', async () => {
    const { wrapper } = mountTab()
    expect(items(wrapper).map((item) => item.get('.item-name').text())).toContain('Bug-Diagnose')
    expect(named(wrapper, 'Vorlagen anlegen …')).toBeDefined()
    // Keine Hinweissätze (Entscheidung 8).
    for (const hint of ['.seed-text', '.templates-intro', '.list-note', '.note.quiet', '.prompt-hint'])
      expect(wrapper.find(hint).exists(), hint).toBe(false)
    expect(wrapper.element.querySelectorAll('[title]:not(button)')).toHaveLength(0)
    // Eine Vorgabe lässt sich nicht löschen.
    expect(named(wrapper, 'Vorlage löschen')).toBeUndefined()
    useWorkflowTemplatesStore().templateLists = {
      repo: [],
      local: [],
      invalid: [
        { origin: 'repo', file: 'kaputt.md' },
        { origin: 'local', file: 'schlecht.md' }
      ]
    }
    await settle()
    expect(
      wrapper
        .get('.invalid')
        .findAll('code')
        .map((c) => c.text())
    ).toEqual(['.minimap/templates/kaputt.md', '(Benutzerdaten)/templates/schlecht.md'])
    wrapper.unmount()
  })

  it('zeigt je Zeile Herkunft, Standard und die Einstiege, und öffnet die erste', () => {
    const repo = templateFile('bauen', {
      name: 'Bauen',
      entries: ['ticket', 'new-ticket'],
      defaults: ['ticket'],
      prompt: 'BAUEN'
    })
    const lokal = templateFile('privat', { origin: 'local', name: 'Privat', entries: [], prompt: 'P' })
    const { wrapper } = mountTab([
      { ...repo, hash: 'a' },
      { ...lokal, hash: 'b' }
    ])
    expect(named(wrapper, 'Vorlagen anlegen …')).toBeUndefined()
    const bauen = itemNamed(wrapper, 'Bauen')
    expect(bauen.findAll('.chip').map((chip) => chip.text())).toEqual(['Standard', 'Repo'])
    expect(bauen.get('.item-line').text()).toBe('Ticket, Neues Ticket')
    expect(
      itemNamed(wrapper, 'Privat')
        .findAll('.chip')
        .map((chip) => chip.text())
    ).toEqual(['Lokal'])
    expect(itemNamed(wrapper, 'Privat').get('.item-line').text()).toBe('nirgends angeboten')
    expect(items(wrapper).some((item) => item.attributes('aria-current') === 'true')).toBe(true)
    expect(wrapper.get('.editor').text()).toContain('Gespeichert')
    wrapper.unmount()
  })
})

describe('ConfigTemplatesTab: Vorlage anlegen', () => {
  it('lässt die ID dem Namen folgen und nennt die Datei je nach Ort; eine neue Vorlage hat kein „Löschen“', async () => {
    const { wrapper } = mountTab()
    await startNewTemplate(wrapper, 'Mein Bug-Check')
    expect(named(wrapper, 'Vorlage löschen')).toBeUndefined()
    expect(wrapper.get('code.path').text()).toBe('.minimap/templates/mein-bug-check.md')
    await field(wrapper, 'Gespeichert').get('select').setValue('local')
    expect(wrapper.get('code.path').text()).toBe('(Benutzerdaten)/templates/mein-bug-check.md')
    expect(wrapper.get('.template-list li:last-child .item-name').text()).toBe('Mein Bug-Check')
    wrapper.unmount()
  })

  it('verlangt Name und Prompt zum Speichern: bis dahin „Nicht gespeichert“, auch beim Verlassen nichts geschrieben', async () => {
    const { wrapper, api } = mountTab([{ ...templateFile('da', { name: 'Da', prompt: 'D' }), hash: 'd1' }])
    await startNewTemplate(wrapper, 'Ohne Prompt')
    await afterDelay()
    expect(wrapper.get('.saved-note').text()).toBe('Nicht gespeichert')
    expect(prompt(wrapper).attributes('aria-invalid')).toBe('true')
    wrapper.unmount()
    await settle()
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
  })

  it('eine neue Vorlage schreibt nicht, solange ihr Name getippt wird: Ihre ID folgt noch dem Namen', async () => {
    const { wrapper, api } = mountTab([{ ...templateFile('da', { name: 'Da', prompt: 'D' }), hash: 'd1' }])
    await named(wrapper, 'Neue Vorlage')!.trigger('click')
    await prompt(wrapper).setValue('Prüfe.')
    // Nur tippen: `setValue` verließe das Feld auch (`change`).
    const name = field(wrapper, 'Name').get('input')
    ;(name.element as HTMLInputElement).value = 'Re'
    await name.trigger('input')
    await afterDelay()
    ;(name.element as HTMLInputElement).value = 'Review genau'
    await name.trigger('input')
    await afterDelay()
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    await field(wrapper, 'Name').get('input').trigger('change')
    await afterDelay()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect(api.workflow.saveTemplate.mock.calls[0]![0]).toMatchObject({ id: 'review-genau', hash: null })
    wrapper.unmount()
  })

  it('fragt bei der ersten eigenen Vorlage nach den Vorgaben, hier nur diese: schreibt Datei, Standard und Eintrag', async () => {
    const { wrapper, api, files, notice } = mountTab()
    await startNewTemplate(wrapper, 'Mein Bug-Check')
    await wrapper.get('input[aria-label="An „Neuer Bug“ anbieten"]').setValue(true)
    await wrapper.get('button[aria-label="Für „Neuer Bug“ zum Standard machen"]').trigger('click')
    await prompt(wrapper).setValue('/diagnosing-bugs {{datei}}')
    await afterDelay()
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    await named(wrapper, 'Nein, nur diese Vorlage')!.trigger('click')
    await settle()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect(api.workflow.saveTemplate).toHaveBeenCalledWith({
      origin: 'repo',
      id: 'mein-bug-check',
      template: {
        name: 'Mein Bug-Check',
        description: '',
        entries: ['ticket', 'new-bug'],
        defaults: ['new-bug'],
        prompt: '/diagnosing-bugs {{datei}}'
      },
      hash: null
    })
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
    expect([...files.keys()]).toEqual(['repo:mein-bug-check'])
    const item = itemNamed(wrapper, 'Mein Bug-Check')
    expect(item.text()).toContain('Repo')
    expect(item.text()).toContain('Standard')
    expect(item.attributes('aria-current')).toBe('true')
    // Still gespeichert: keine Meldung (Entscheidung 4).
    expect(wrapper.find('.saved-note').exists()).toBe(false)
    expect(notice).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('fragt: „Abbrechen“ schreibt nichts; „Ja“ legt erst die Vorlage, dann die Vorgaben am selben Ort an und meldet die Zahl', async () => {
    const { wrapper, api, files } = mountTab()
    await startNewTemplate(wrapper, 'Mein Check')
    await prompt(wrapper).setValue('Prüfe {{ticket}}.')
    await afterDelay()
    const question = wrapper.get('#templates-seed-ask')
    expect(question.text()).toContain('Das ist die erste Vorlage als Datei.')
    expect(question.text()).toContain('bei Ticket nicht mehr')
    expect(question.text()).toContain('im Repository')
    await wrapper.get('.note[aria-labelledby="templates-seed-ask"]').findAll('button')[0]!.trigger('click')
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(false)
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()

    // Die nächste Eingabe fragt wieder.
    await prompt(wrapper).setValue('Prüfe {{ticket}}!')
    await afterDelay()
    await named(wrapper, 'Ja, mit anlegen')!.trigger('click')
    await settle()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(1)
    expect(api.workflow.seedTemplates).toHaveBeenCalledWith({ origin: 'repo' })
    const seeded = useWorkflowTemplatesStore().builtinTemplates.length
    expect(files.size).toBe(seeded + 1)
    expect(files.has('repo:mein-check')).toBe(true)
    expect(wrapper.get('.saved-note').text()).toMatch(/^Vorlage „Mein Check“ gespeichert\. \d+ Vorlagen angelegt/)
    expect(itemNamed(wrapper, 'Grilling')).toBeDefined()
    // Es gibt jetzt Dateien: Die Frage kommt nicht wieder.
    await prompt(wrapper).setValue('Prüfe {{ticket}} genau.')
    await afterDelay()
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(false)
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(2)
    expect(files.get('repo:mein-check')!.prompt).toContain('genau')
    wrapper.unmount()
  })
})

describe('ConfigTemplatesTab: Standard, Verdecken, Löschen', () => {
  const eigene = [
    { ...templateFile('a', { name: 'A', entries: ['ticket'], defaults: ['ticket'], prompt: 'A' }), hash: 'a1' },
    { ...templateFile('b', { name: 'B', entries: ['ticket'], defaults: [], prompt: 'B' }), hash: 'b1' }
  ]

  it('macht eine andere Vorlage zum Standard und nimmt die Markierung der bisherigen beim Speichern weg', async () => {
    const { wrapper, api, files } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    expect(entryRow(wrapper, 'Ticket').text()).toContain('Standard: A')
    await wrapper.get('button[aria-label="Für „Ticket“ zum Standard machen"]').trigger('click')
    expect(entryRow(wrapper, 'Ticket').find('.chip.standard').exists()).toBe(true)
    await afterDelay()
    expect(api.workflow.saveTemplate).toHaveBeenCalledTimes(2)
    expect(files.get('repo:b')!.defaults).toEqual(['ticket'])
    expect(files.get('repo:a')!.defaults).toEqual([])
    expect(itemNamed(wrapper, 'B').text()).toContain('Standard')
    expect(itemNamed(wrapper, 'A').text()).not.toContain('Standard')
    wrapper.unmount()
  })

  it('sagt bei einer lokalen Vorlage gleicher ID, dass sie die Repo-Vorlage verdeckt', () => {
    const { wrapper } = mountTab([
      { ...eigene[0]! },
      { ...templateFile('a', { name: 'A lokal', origin: 'local', entries: ['ticket'], prompt: 'L' }), hash: 'l1' }
    ])
    expect(itemNamed(wrapper, 'A').get('.item-line').text()).toContain('von lokaler Vorlage überschrieben')
    wrapper.unmount()
  })

  it('löscht erst nach Rückfrage, mit dem gelesenen Stand der Datei', async () => {
    const { wrapper, api, files, notice } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    await named(wrapper, 'Vorlage löschen')!.trigger('click')
    expect(wrapper.get('.remove-confirm').text()).toContain('„B“ löschen? Die Datei wird entfernt.')
    expect(api.workflow.deleteTemplate).not.toHaveBeenCalled()
    await named(wrapper, 'Behalten')!.trigger('click')
    expect(wrapper.find('.remove-confirm').exists()).toBe(false)
    await named(wrapper, 'Vorlage löschen')!.trigger('click')
    await named(wrapper, 'Löschen')!.trigger('click')
    await settle()
    expect(api.workflow.deleteTemplate).toHaveBeenCalledWith({ origin: 'repo', id: 'b', hash: 'b1' })
    expect(files.has('repo:b')).toBe(false)
    expect(items(wrapper).map((item) => item.get('.item-name').text())).not.toContain('B')
    expect(notice).toHaveBeenCalledWith('Vorlage „B“ gelöscht.')
    expect(wrapper.get('.none').text()).toBeTruthy()
    wrapper.unmount()
  })

  it('lädt bei unverändertem Entwurf still neu; bei geändertem sagt es „außerhalb geändert“, überschreibt nichts und lädt auf „Neu laden“', async () => {
    const { wrapper, api, outside, files } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    outside('repo', 'b', { prompt: 'Still neu' })
    await settle()
    expect(wrapper.find('.note[role="alert"]').exists()).toBe(false)
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Still neu')

    await prompt(wrapper).setValue('Mein Entwurf')
    outside('repo', 'b', { prompt: 'Von außen geändert' })
    await settle()
    expect(wrapper.get('.note[role="alert"]').text()).toContain('außerhalb geändert, während du sie bearbeitest')
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    expect(files.get('repo:b')!.prompt).toBe('Von außen geändert')
    await named(wrapper, 'Neu laden')!.trigger('click')
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Von außen geändert')
    wrapper.unmount()
  })

  it('schreibt vor dem Wechsel der Vorlage die geänderte, statt zu fragen', async () => {
    const { wrapper, files } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    await prompt(wrapper).setValue('Geändert')
    await itemNamed(wrapper, 'A').trigger('click')
    await settle()
    expect(files.get('repo:b')!.prompt).toBe('Geändert')
    expect(wrapper.find('.note[role="alert"]').exists()).toBe(false)
    expect(itemNamed(wrapper, 'A').attributes('aria-current')).toBe('true')
    wrapper.unmount()
  })

  it('fragt vor dem Wechsel der Vorlage, wenn sich der geänderte Entwurf nicht schreiben lässt', async () => {
    const { wrapper } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    await prompt(wrapper).setValue('')
    await itemNamed(wrapper, 'A').trigger('click')
    await settle()
    expect(wrapper.get('.note[role="alert"]').text()).toContain('Änderungen an „B“ verwerfen?')
    expect(itemNamed(wrapper, 'B').attributes('aria-current')).toBe('true')
    await named(wrapper, 'Verwerfen')!.trigger('click')
    expect(itemNamed(wrapper, 'A').attributes('aria-current')).toBe('true')
    wrapper.unmount()
  })

  it('zeigt, was nicht gespeichert werden konnte, und lässt den Entwurf stehen', async () => {
    const { wrapper, api } = mountTab(eigene)
    api.workflow.saveTemplate.mockResolvedValueOnce({
      kind: 'failed',
      reason: 'no-space',
      entry: '.minimap/templates/b.md'
    })
    await itemNamed(wrapper, 'B').trigger('click')
    await prompt(wrapper).setValue('Geändert')
    await afterDelay()
    expect(wrapper.get('.error').text()).toContain('Es ist kein Speicherplatz mehr frei.')
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Geändert')
    wrapper.unmount()
  })
})

describe('ConfigTemplatesTab: Vorgaben als Dateien anlegen', () => {
  it('bricht ohne Anlegen ab; sonst zeigt es erst die Vorschau und legt dann an', async () => {
    const { wrapper, api, files } = mountTab()
    await named(wrapper, 'Vorlagen anlegen …')!.trigger('click')
    expect(wrapper.get('.seed-choice').attributes('role')).toBe('group')
    await named(wrapper, 'Abbrechen')!.trigger('click')
    expect(named(wrapper, 'Vorlagen anlegen …')).toBeDefined()
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()

    await named(wrapper, 'Vorlagen anlegen …')!.trigger('click')
    await named(wrapper, 'Im Repository')!.trigger('click')
    await settle()
    expect(api.workflow.planTemplates).toHaveBeenCalledWith({ origin: 'repo' })
    expect(wrapper.get('.seed-question').text()).toBe('So wird angelegt, in .minimap/templates/:')
    expect(wrapper.findAll('.seed-plan li').length).toBeGreaterThan(5)
    expect(files.size).toBe(0)
    await named(wrapper, 'Anlegen')!.trigger('click')
    await settle()
    expect(api.workflow.seedTemplates).toHaveBeenCalledWith({ origin: 'repo' })
    expect(files.size).toBeGreaterThan(5)
    expect(wrapper.find('.seed').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('ConfigTemplatesTab: Anbieter und Modell', () => {
  it('lässt Anbieter und Modell bearbeiten und speichert sie in der Vorlage', async () => {
    const repo = templateFile('review', { name: 'Review', prompt: 'Prüfen', hash: 'h1' })
    const { wrapper, api } = mountTab([repo])
    await itemNamed(wrapper, 'Review').trigger('click')
    const providerSelect = wrapper
      .findAll('label.field')
      .find((label) => label.get('.caption').text() === 'Anbieter')!
      .get('select')
    await providerSelect.setValue('gemini')
    await settle()
    await field(wrapper, 'Modell').get('select').setValue('gemini-4-neon-high')
    await afterDelay()
    expect(api.workflow.saveTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'review',
        template: expect.objectContaining({ provider: 'gemini', model: 'gemini-4-neon-high' })
      })
    )
    wrapper.unmount()
  })
})
