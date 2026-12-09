import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { ticket } from '../../../../builders'
import type { PromptSubject } from '../../../../../../src/shared/workflow/prompt'
import TemplatePicker from '../../../../../../src/renderer/src/components/workflow/TemplatePicker.vue'
import { seedWorkflow, templateFile } from './test-support'

const bauen = templateFile('bauen', {
  name: 'Bauen',
  entries: ['ticket'],
  defaults: ['ticket'],
  prompt: 'BAUEN {{file}}',
  target: 'verify'
})
const bleiben = templateFile('bleiben', {
  name: 'Bleiben',
  description: 'Ohne Wandern',
  entries: ['ticket'],
  prompt: 'BLEIBEN {{file}}',
  target: ''
})
const lokal = templateFile('lokal', { origin: 'local', name: 'Lokal', entries: ['ticket'], prompt: 'LOKAL' })
const path = '.scratch/alpha/issues/01-t.md'
const subject: PromptSubject = {
  kind: 'ticket',
  ticket: { path, type: 'task', status: 'ready-for-agent', stage: 'ready', references: [] },
  feature: undefined
}

function mountPicker(props: Record<string, unknown> = {}, subjectOf: PromptSubject = subject) {
  const seeded = seedWorkflow({
    snapshot: { tickets: [ticket({ path, stage: 'ready' })] },
    lists: { repo: [bauen, bleiben], local: [lokal] }
  })
  const mounted = mountWithApp(TemplatePicker, {
    props: { entry: 'ticket', subject: subjectOf, ...props },
    pinia: seeded.pinia,
    attach: true
  })
  return { ...mounted, ...seeded }
}

const names = (wrapper: ReturnType<typeof mountPicker>['wrapper']): string[] =>
  wrapper.findAll('.option-name').map((e) => e.text())

describe('TemplatePicker', () => {
  it('listet die Vorlagen des Einstiegs mit Herkunft und markiert den Standard', () => {
    const { wrapper } = mountPicker()
    expect(wrapper.get('h1').text()).toBe('Session mit Vorlage starten')
    expect(names(wrapper)).toEqual(['Bauen', 'Bleiben', 'Lokal'])
    const first = wrapper.findAll('.template-option')[0]!
    expect(first.find('.chip.standard').text()).toBe('Standard')
    expect(first.findAll('.chip').map((c) => c.text())).toEqual(['Standard', 'Repo'])
    expect(
      wrapper
        .findAll('.template-option')[2]!
        .findAll('.chip')
        .map((c) => c.text())
    ).toEqual(['Lokal'])
    expect(wrapper.findAll('.template-option')[1]!.find('.option-description').text()).toBe('Ohne Wandern')
    wrapper.unmount()
  })

  it('wählt den Standard vor, zeigt Datei, Ziel und gefüllten Prompt und fokussiert die Vorlage', () => {
    const { wrapper } = mountPicker()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(`BAUEN ${path}`)
    expect(wrapper.get('.preview-info').text()).toBe(
      '.minimap/templates/bauen.md · Das Ticket wandert nach „Nachprüfen“.'
    )
    expect(document.activeElement).toBe(wrapper.find('input:checked').element)
    wrapper.unmount()
  })

  it('wechselt die Vorlage und sagt, wo das Ticket bleibt und wo die lokale Datei liegt', async () => {
    const { wrapper } = mountPicker()
    await wrapper.findAll('input[type="radio"]')[1]!.setValue()
    expect(wrapper.get('.preview-info').text()).toBe(
      '.minimap/templates/bleiben.md · Das Ticket bleibt in seiner Spalte.'
    )
    await wrapper.findAll('input[type="radio"]')[2]!.setValue()
    expect(wrapper.get('.preview-info').text()).toContain('(Benutzerdaten)/templates/lokal.md')
    wrapper.unmount()
  })

  it('merkt geänderte Texte je Vorlage, meldet sie beim Start und setzt zurück', async () => {
    const { wrapper } = mountPicker()
    const reset = wrapper.get('button.side-action')
    expect(reset.attributes('disabled')).toBeDefined()
    await wrapper.get('textarea').setValue('Eigener Auftrag')
    expect(wrapper.get('.edited').text()).toBe('Für diese Session geändert.')
    await wrapper.findAll('input[type="radio"]')[1]!.setValue()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(`BLEIBEN ${path}`)
    await wrapper.findAll('input[type="radio"]')[0]!.setValue()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Eigener Auftrag')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('start')![0]).toEqual([
      { template: expect.objectContaining({ id: 'bauen' }), text: 'Eigener Auftrag' }
    ])
    await wrapper.get('button.side-action').trigger('click')
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(`BAUEN ${path}`)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('start')![1]).toEqual([{ template: expect.objectContaining({ id: 'bauen' }) }])
    wrapper.unmount()
  })

  it('bietet „Mit Optionen…“ nur mit Beschriftung an und meldet es als `withOptions`', async () => {
    const without = mountPicker()
    expect(without.wrapper.find('button.with-options').exists()).toBe(false)
    without.wrapper.unmount()
    const { wrapper } = mountPicker({ optionsLabel: 'Mit Optionen…' })
    await wrapper.get('textarea').setValue('Eigener Auftrag für #02')
    await wrapper.get('button.with-options').trigger('click')
    expect(wrapper.emitted('start')![0]).toEqual([
      { template: expect.objectContaining({ id: 'bauen' }), text: 'Eigener Auftrag für #02', withOptions: true }
    ])
    wrapper.unmount()
  })

  it('verbraucht Esc (preventDefault) und meldet `close`', async () => {
    const { wrapper } = mountPicker()
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('startet mit dem Knopf „Weiter“ und zeigt den Kontext', async () => {
    const { wrapper } = mountPicker({ startLabel: 'Weiter', context: 'Für #01 T' })
    expect(wrapper.get('p.hint').text()).toBe('Für #01 T')
    expect(wrapper.get('button[type="submit"]').text()).toMatch(/^Weiter/)
    wrapper.unmount()
  })
})

describe('TemplatePicker für eine Session ohne Feature', () => {
  const file = '@"Meine Notiz (alt).md"'

  it('nennt die Vorgaben, ohne Standard, und füllt die Datei in den Prompt (Raster)', () => {
    const { wrapper } = mountPicker(
      { entry: 'session', title: 'Neue Session mit Vorlage', startLabel: 'Weiter', context: 'Ohne Feature.' },
      { kind: 'session' }
    )
    expect(wrapper.get('h1').text()).toBe('Neue Session mit Vorlage')
    expect(names(wrapper)).toEqual([
      'Grilling ohne Ticket',
      'Idee zu Feature',
      'Recherche ohne Ticket',
      'Worktree vorbereiten'
    ])
    expect(wrapper.find('.chip.standard').exists()).toBe(false)
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toMatch(/^\/grilling\n\n/)
    expect(wrapper.get('.hint').text()).toBe('Ohne Feature.')
    expect(wrapper.find('.with-options').exists()).toBe(false)
    wrapper.unmount()
  })

  it('stellt „Keine Vorlage“ voran, wählt sie vor, fokussiert sie und nennt nur die Datei', () => {
    const { wrapper } = mountPicker({ entry: 'session', none: true, startLabel: 'Weiter' }, { kind: 'session', file })
    expect(names(wrapper)).toEqual([
      'Keine Vorlage',
      'Grilling ohne Ticket',
      'Idee zu Feature',
      'Recherche ohne Ticket',
      'Worktree vorbereiten'
    ])
    expect(wrapper.findAll('.template-option')[0]!.find('.chip').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.find('input:checked').element)
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(`${file} `)
    expect(wrapper.get('.preview-info').text()).toBe('Ohne Vorlage: Der Prompt nennt nur die Datei.')
    wrapper.unmount()
  })

  it('spricht bei mehreren Dateien von Dateien', () => {
    const { wrapper } = mountPicker({ entry: 'session', none: true, files: 3 }, { kind: 'session', file: '@a @b @c' })
    expect(wrapper.get('.preview-info').text()).toBe('Ohne Vorlage: Der Prompt nennt nur die Dateien.')
    expect(wrapper.get('.option-description').text()).toBe('Nur die Dateien im Prompt.')
    wrapper.unmount()
  })

  it('setzt die Datei hinter den Skill, wenn der Prompt keinen Platzhalter hat, und „Weiter“ meldet den geänderten Text', async () => {
    const { wrapper, workflow } = mountPicker(
      { entry: 'session', none: true, startLabel: 'Weiter' },
      { kind: 'session', file }
    )
    const radios = wrapper.findAll('input[type="radio"]')
    await radios[2]!.setValue()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toMatch(
      /^@"Meine Notiz \(alt\)\.md"\n\nIch habe eine Idee/
    )
    await radios[1]!.setValue()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toMatch(
      /^\/grilling @"Meine Notiz \(alt\)\.md"\n\n/
    )
    const picked = workflow.templatesOf('session')[0]!
    await wrapper.get('textarea').setValue('Bereite den Worktree vor, dann warte.')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('start')![0]).toEqual([
      { template: expect.objectContaining({ id: picked.id }), text: 'Bereite den Worktree vor, dann warte.' }
    ])
    wrapper.unmount()
  })

  it('meldet „Keine Vorlage“ als Vorlage mit leerer ID und leerem Prompt', async () => {
    const { wrapper } = mountPicker(
      { entry: 'session', none: true, startLabel: 'Weiter' },
      { kind: 'session', file: '@README.md' }
    )
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('start')![0]).toEqual([{ template: expect.objectContaining({ id: '', prompt: '' }) }])
    wrapper.unmount()
  })
})
