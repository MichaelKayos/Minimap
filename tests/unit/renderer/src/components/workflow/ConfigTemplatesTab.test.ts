import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { SeedEntry, SessionTemplate, TemplateFileOrigin } from '@src/shared/workflow/templates'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'
import { seedWorkflow, settle, templateFile } from './test-support'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'

type Workflow = ReturnType<typeof seedWorkflow>['workflow']

/** Die Dateien im Speicher: schreibt wie der Hauptprozess und meldet den neuen Stand wie `templatesChanged`. */
function fakeFiles(workflow: Workflow, existing: SessionTemplate[] = []) {
  const files = new Map<string, SessionTemplate>(
    existing.map((template) => [`${template.origin}:${template.id}`, template])
  )
  let counter = 0
  const publish = (): void => {
    const of = (origin: TemplateFileOrigin) => [...files.values()].filter((file) => file.origin === origin)
    useWorkflowTemplatesStore().templateLists = { repo: of('repo'), local: of('local'), invalid: [] }
  }
  publish()
  return {
    files,
    outside(origin: TemplateFileOrigin, id: string, fields: Partial<SessionTemplate>): void {
      const key = `${origin}:${id}`
      files.set(key, { ...files.get(key)!, ...fields, hash: `h${++counter}` })
      publish()
    },
    handlers: {
      saveTemplate: vi.fn(
        ({
          origin,
          id,
          template,
          hash
        }: {
          origin: TemplateFileOrigin
          id: string
          template: Partial<SessionTemplate>
          hash?: string | null
        }) => {
          const current = files.get(`${origin}:${id}`)
          if (hash === null && current) return Promise.resolve({ kind: 'exists' as const })
          if (typeof hash === 'string' && current?.hash !== hash) return Promise.resolve({ kind: 'changed' as const })
          const saved = {
            ...templateFile(id, { origin }),
            ...template,
            id,
            origin,
            hash: `h${++counter}`
          } as SessionTemplate
          files.set(`${origin}:${id}`, saved)
          publish()
          return Promise.resolve({ kind: 'saved' as const, template: saved })
        }
      ),
      deleteTemplate: vi.fn(({ origin, id, hash }: { origin: TemplateFileOrigin; id: string; hash?: string }) => {
        const current = files.get(`${origin}:${id}`)
        if (!current) return Promise.resolve({ kind: 'missing' as const })
        if (hash !== undefined && current.hash !== hash) return Promise.resolve({ kind: 'changed' as const })
        files.delete(`${origin}:${id}`)
        publish()
        return Promise.resolve({ kind: 'deleted' as const })
      }),
      planTemplates: vi.fn(({ origin }: { origin: TemplateFileOrigin }) =>
        Promise.resolve(planOf(workflow, files, origin))
      ),
      seedTemplates: vi.fn(({ origin }: { origin: TemplateFileOrigin }) => {
        const entries = planOf(workflow, files, origin)
        for (const entry of entries) {
          if (entry.action === 'create')
            files.set(`${origin}:${entry.id}`, {
              ...useWorkflowTemplatesStore().builtinTemplates.find(({ id }) => id === entry.id)!,
              origin,
              hash: `h${++counter}`
            })
        }
        publish()
        return Promise.resolve(entries)
      })
    }
  }
}

function planOf(workflow: Workflow, files: Map<string, SessionTemplate>, origin: TemplateFileOrigin): SeedEntry[] {
  return useWorkflowTemplatesStore().builtinTemplates.map(
    ({ id }) =>
      (files.has(`${origin}:${id}`) ? { id, action: 'skip', reason: 'exists' } : { id, action: 'create' }) as SeedEntry
  )
}

function mountTab(existing: SessionTemplate[] = []) {
  const seeded = seedWorkflow()
  const files = fakeFiles(seeded.workflow, existing)
  const notice = vi.spyOn(useNoticesStore(seeded.pinia), 'showNotice').mockImplementation(() => undefined)
  const mounted = mountWithApp(ConfigTemplatesTab, {
    pinia: seeded.pinia,
    api: { workflow: files.handlers as never },
    attach: true
  })
  return { ...mounted, ...seeded, files: files.files, outside: files.outside, notice }
}

type Wrapper = ReturnType<typeof mountTab>['wrapper']
const items = (wrapper: Wrapper) => wrapper.findAll('.template-list .template-item')
const itemNamed = (wrapper: Wrapper, name: string) =>
  items(wrapper).find((item) => item.get('.item-name').text() === name)!
const named = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text() === text)
const field = (wrapper: Wrapper, caption: string) =>
  wrapper.findAll('label.field').find((label) => label.get('.caption').text().startsWith(caption))!
const prompt = (wrapper: Wrapper) => wrapper.get('#template-prompt')
const entryRow = (wrapper: Wrapper, name: string) =>
  wrapper.findAll('.entry-row').find((row) => row.get('.entry-toggle').text() === name)!

async function startNewTemplate(wrapper: Wrapper, name: string, origin: 'repo' | 'local' = 'repo'): Promise<void> {
  await named(wrapper, 'Neue Vorlage')!.trigger('click')
  await field(wrapper, 'Name').get('input').setValue(name)
  await field(wrapper, 'Gespeichert').get('select').setValue(origin)
}

describe('ConfigTemplatesTab: Liste', () => {
  it('zeigt ohne Dateien die Vorgaben und „Vorlagen anlegen …“', () => {
    const { wrapper } = mountTab()
    expect(items(wrapper).map((item) => item.get('.item-name').text())).toContain('Bug-Diagnose')
    expect(named(wrapper, 'Vorlagen anlegen …')).toBeDefined()
    expect(wrapper.get('.seed-text').text()).toBe(
      'Noch keine Vorlage liegt als Datei vor; es gelten die eingebauten Vorgaben. Bearbeiten und Speichern legt eine davon als Datei an.'
    )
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

  it('nennt Dateien, die nicht taugen', async () => {
    const { wrapper } = mountTab()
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
})

describe('ConfigTemplatesTab: Vorlage anlegen (Reiter „Vorlagen“)', () => {
  it('lässt die ID dem Namen folgen und nennt die Datei je nach Ort', async () => {
    const { wrapper } = mountTab()
    await startNewTemplate(wrapper, 'Mein Bug-Check')
    expect(wrapper.get('code.path').text()).toBe('.minimap/templates/mein-bug-check.md')
    await field(wrapper, 'Gespeichert').get('select').setValue('local')
    expect(wrapper.get('code.path').text()).toBe('(Benutzerdaten)/templates/mein-bug-check.md')
    expect(wrapper.get('.template-list li:last-child .item-name').text()).toBe('Mein Bug-Check')
    wrapper.unmount()
  })

  it('zeigt je Einstieg den Zustand: ohne Angebot kein stiller Standard, mit „Zum Standard machen“', async () => {
    const { wrapper } = mountTab()
    await startNewTemplate(wrapper, 'Mein Bug-Check')
    const session = wrapper.get('input[aria-label="An „Session ohne Feature“ anbieten"]')
    await session.setValue(true)
    expect(entryRow(wrapper, 'Session ohne Feature').text()).toContain('Standard: keine')
    await session.setValue(false)
    expect(entryRow(wrapper, 'Session ohne Feature').text()).toContain('nicht angeboten')
    await wrapper.get('input[aria-label="An „Neuer Bug“ anbieten"]').setValue(true)
    await wrapper.get('button[aria-label="Für „Neuer Bug“ zum Standard machen"]').trigger('click')
    expect(entryRow(wrapper, 'Neuer Bug').get('.chip.standard').text()).toBe('Standard')
    expect(entryRow(wrapper, 'Neuer Bug').find('button.link').exists()).toBe(false)
    wrapper.unmount()
  })

  it('verlangt Name und Prompt zum Speichern', async () => {
    const { wrapper } = mountTab()
    await named(wrapper, 'Neue Vorlage')!.trigger('click')
    expect(wrapper.vm.canSave).toBe(false)
    expect(wrapper.vm.blocker).toBe('Der Prompt darf nicht leer sein.')
    await field(wrapper, 'Name').get('input').setValue('')
    expect(wrapper.vm.blocker).toBe('Die Vorlage braucht einen Namen.')
    await field(wrapper, 'Name').get('input').setValue('Mein Check')
    await prompt(wrapper).setValue('Prüfe.')
    expect(wrapper.vm.canSave).toBe(true)
    expect(wrapper.vm.blocker).toBeUndefined()
    wrapper.unmount()
  })

  it('fragt bei der ersten eigenen Vorlage nach den Vorgaben, hier nur diese: schreibt Datei, Standard und Eintrag', async () => {
    const { wrapper, api, files, notice } = mountTab()
    await startNewTemplate(wrapper, 'Mein Bug-Check')
    await wrapper.get('input[aria-label="An „Neuer Bug“ anbieten"]').setValue(true)
    await wrapper.get('button[aria-label="Für „Neuer Bug“ zum Standard machen"]').trigger('click')
    await prompt(wrapper).setValue('/diagnosing-bugs {{datei}}')
    await wrapper.vm.save()
    await settle()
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
    expect(wrapper.get('.saved-note').text()).toBe('Vorlage „Mein Bug-Check“ gespeichert.')
    expect(notice).toHaveBeenCalledWith('Vorlage „Mein Bug-Check“ gespeichert.')
    wrapper.unmount()
  })

  it('fragt: „Abbrechen“ schreibt nichts, die Frage nennt den Einstieg und den Ort', async () => {
    const { wrapper, api } = mountTab()
    await startNewTemplate(wrapper, 'Mein Check')
    await prompt(wrapper).setValue('Prüfe {{ticket}}.')
    await wrapper.vm.save()
    await settle()
    const question = wrapper.get('#templates-seed-ask')
    expect(question.text()).toContain('Das ist die erste Vorlage als Datei.')
    expect(question.text()).toContain('bei Ticket nicht mehr')
    expect(question.text()).toContain('im Repository')
    await wrapper.get('.note[aria-labelledby="templates-seed-ask"]').findAll('button')[0]!.trigger('click')
    expect(wrapper.find('#templates-seed-ask').exists()).toBe(false)
    expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('legt bei „Ja“ erst die Vorlage, dann die Vorgaben am selben Ort an und meldet die Zahl', async () => {
    const { wrapper, api, files } = mountTab()
    await startNewTemplate(wrapper, 'Mein Check')
    await prompt(wrapper).setValue('Prüfe {{ticket}}.')
    await wrapper.vm.save()
    await settle()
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
    await wrapper.vm.save()
    await settle()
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
    await wrapper.vm.save()
    await settle()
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

  it('bietet „Löschen“ weder bei einer neuen Vorlage noch bei einer Vorgabe an', async () => {
    const { wrapper } = mountTab()
    expect(named(wrapper, 'Vorlage löschen')).toBeUndefined()
    await named(wrapper, 'Neue Vorlage')!.trigger('click')
    expect(named(wrapper, 'Vorlage löschen')).toBeUndefined()
    wrapper.unmount()
  })

  it('sagt „außerhalb geändert“ bei geändertem Entwurf, überschreibt nichts und lädt auf „Neu laden“', async () => {
    const { wrapper, api, outside, files } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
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

  it('lädt bei unverändertem Entwurf still neu', async () => {
    const { wrapper, outside } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    outside('repo', 'b', { prompt: 'Von außen geändert' })
    await settle()
    expect(wrapper.find('.note[role="alert"]').exists()).toBe(false)
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Von außen geändert')
    wrapper.unmount()
  })

  it('fragt vor dem Wechsel der Vorlage, wenn der Entwurf geändert ist', async () => {
    const { wrapper } = mountTab(eigene)
    await itemNamed(wrapper, 'B').trigger('click')
    await prompt(wrapper).setValue('Geändert')
    await itemNamed(wrapper, 'A').trigger('click')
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
    await wrapper.vm.save()
    await settle()
    expect(wrapper.get('.error').text()).toContain('Es ist kein Speicherplatz mehr frei.')
    expect((prompt(wrapper).element as HTMLTextAreaElement).value).toBe('Geändert')
    wrapper.unmount()
  })
})

describe('ConfigTemplatesTab: Vorgaben als Dateien anlegen', () => {
  it('zeigt erst die Vorschau und legt dann an', async () => {
    const { wrapper, api, files } = mountTab()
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

  it('bricht ab, ohne etwas anzulegen', async () => {
    const { wrapper, api } = mountTab()
    await named(wrapper, 'Vorlagen anlegen …')!.trigger('click')
    expect(wrapper.get('.seed-choice').attributes('role')).toBe('group')
    await named(wrapper, 'Abbrechen')!.trigger('click')
    expect(named(wrapper, 'Vorlagen anlegen …')).toBeDefined()
    expect(api.workflow.seedTemplates).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
