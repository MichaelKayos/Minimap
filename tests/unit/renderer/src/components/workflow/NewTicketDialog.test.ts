import { describe, expect, it, vi } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { mountWithApp } from '@tests/unit/mount'
import type { CreateResult } from '@src/shared/workflow/model'
import NewTicketDialog from '@src/renderer/src/components/workflow/NewTicketDialog.vue'
import { seedWorkflow, settle } from './test-support'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'

interface Options {
  bug?: boolean
  config?: { ticketSession?: boolean }
  choice?: { ticket?: boolean; bug?: boolean }
  createTicket?: () => Promise<CreateResult>
}

function mountDialog({ bug, config, choice, createTicket }: Options = {}) {
  const seeded = seedWorkflow({
    ...(config ? { config } : {}),
    featureId: 'alpha',
    snapshot: { tickets: [ticket({ number: '01' }), ticket({ number: '03', path: '.scratch/alpha/issues/03-x.md' })] }
  })
  const settings = useSettingsStore(seeded.pinia)
  settings.values = { ...settings.values, workflowTicketSession: choice?.ticket, workflowBugSession: choice?.bug }
  const opened = vi.spyOn(useWorkflowBoardStore(seeded.pinia), 'openCreated').mockImplementation(() => undefined)
  const mounted = mountWithApp(NewTicketDialog, {
    props: bug === undefined ? {} : { bug },
    pinia: seeded.pinia,
    api: {
      workflow: {
        createTicket:
          createTicket ?? (() => Promise.resolve({ kind: 'created', path: '.scratch/alpha/issues/04-vier.md' }))
      }
    },
    attach: true
  })
  return { ...mounted, ...seeded, opened }
}

type Wrapper = ReturnType<typeof mountDialog>['wrapper']
const titleInput = (wrapper: Wrapper) => wrapper.get('input[type="text"]')
const startBox = (wrapper: Wrapper) => wrapper.get('label.toggle input')
const submit = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')
const checked = (wrapper: Wrapper): boolean => (startBox(wrapper).element as HTMLInputElement).checked

describe('NewTicketDialog: Ticket', () => {
  it('zeigt die Datei, die entstehen wird, mit der nächsten Nummer', async () => {
    const { wrapper } = mountDialog()
    expect(wrapper.get('h1').text()).toBe('Neues Ticket')
    expect(wrapper.get('#new-ticket-result').text()).toBe('.scratch/alpha/issues/04-ticket.md')
    await titleInput(wrapper).setValue('Vier')
    expect(wrapper.get('#new-ticket-result').text()).toBe('.scratch/alpha/issues/04-vier.md')
    wrapper.unmount()
  })

  it('bietet alle Typen außer Bug an und erklärt den gewählten', async () => {
    const { wrapper } = mountDialog()
    const values = wrapper.findAll('select option').map((o) => o.attributes('value'))
    expect(values).toEqual(['task', 'research', 'prototype', 'grilling', 'review'])
    expect(wrapper.find('option[value="bug"]').exists()).toBe(false)
    expect(wrapper.get('#new-ticket-type-hint').text()).toBe('Etwas bauen oder ändern, mit Abnahmekriterien.')
    await wrapper.get('select').setValue('research')
    expect(wrapper.get('#new-ticket-type-hint').text()).toBe(
      'Ein Agent liest Primärquellen, das Ergebnis kommt nach research/.'
    )
    wrapper.unmount()
  })

  it('sperrt das Anlegen ohne Titel und nennt erst nach einer Eingabe, was fehlt', async () => {
    const { wrapper } = mountDialog()
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.find('#new-ticket-missing').exists()).toBe(false)
    await wrapper.get('textarea').setValue('Nur Beschreibung')
    expect(wrapper.get('#new-ticket-missing').text()).toBe('Noch leer: Titel')
    expect(submit(wrapper).attributes('title')).toBe('Noch leer: Titel')
    await titleInput(wrapper).setValue('Vier')
    expect(wrapper.find('#new-ticket-missing').exists()).toBe(false)
    expect(submit(wrapper).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('legt an: Anfrage mit Feature, Titel, Typ und Beschreibung, dann schließen und das Ticket öffnen', async () => {
    const { wrapper, api, opened } = mountDialog()
    await titleInput(wrapper).setValue(' Vier ')
    await wrapper.get('textarea').setValue('Neu aus dem Board.')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.createTicket).toHaveBeenCalledWith({
      feature: 'alpha',
      title: 'Vier',
      type: 'task',
      description: 'Neu aus dem Board.'
    })
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(opened).toHaveBeenCalledWith(
      '.scratch/alpha/issues/04-vier.md',
      'Ticket .scratch/alpha/issues/04-vier.md angelegt.',
      { entry: 'new-ticket', choice: undefined }
    )
    wrapper.unmount()
  })

  it('legt ohne Haken an, ohne eine Session zu verlangen', async () => {
    const { wrapper, opened } = mountDialog()
    await titleInput(wrapper).setValue('Elf')
    await startBox(wrapper).setValue(false)
    expect(submit(wrapper).text()).toMatch(/^Ticket anlegen/)
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(opened.mock.calls[0]![2]).toBeUndefined()
    wrapper.unmount()
  })

  it.each([
    [{ kind: 'invalid', reason: 'sunset' }, 'eingestellt'],
    [{ kind: 'invalid', reason: 'root' }, 'Basisordner'],
    [{ kind: 'invalid', reason: 'name' }, 'Dateiname'],
    [
      { kind: 'failed', reason: 'no-space', entry: '.scratch/alpha/issues', created: [] },
      'Es ist kein Speicherplatz mehr frei.'
    ]
  ] as [CreateResult, string][])('zeigt für %j eine Meldung und bleibt offen', async (result, text) => {
    const { wrapper, opened } = mountDialog({ createTicket: () => Promise.resolve(result) })
    await titleInput(wrapper).setValue('Vier')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain(text)
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(opened).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('zeigt einen Fehler der Anfrage lesbar', async () => {
    const { wrapper } = mountDialog({ createTicket: () => Promise.reject(new Error('Verbindung weg')) })
    await titleInput(wrapper).setValue('Vier')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.error').text()).toContain('Verbindung weg')
    wrapper.unmount()
  })

  it('wartet beim Schreiben: der Knopf heißt „Wird angelegt …“', async () => {
    let finish: (value: CreateResult) => void = () => undefined
    const { wrapper } = mountDialog({ createTicket: () => new Promise((resolve) => (finish = resolve)) })
    await titleInput(wrapper).setValue('Vier')
    await wrapper.get('form').trigger('submit')
    expect(submit(wrapper).text()).toMatch(/^Wird angelegt/)
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    finish({ kind: 'created', path: 'x.md' })
    await settle()
    wrapper.unmount()
  })
})

describe('NewTicketDialog: „Danach gleich eine Session starten“', () => {
  it('beginnt mit der Einstellung des Ordners, wenn es noch keine Wahl gibt', () => {
    expect(checked(mountDialog({ config: { ticketSession: true } }).wrapper)).toBe(true)
    expect(checked(mountDialog({ config: { ticketSession: false } }).wrapper)).toBe(false)
  })

  it('beginnt mit der letzten Wahl dieses Dialogs, die der Einstellung vorgeht', () => {
    expect(checked(mountDialog({ config: { ticketSession: true }, choice: { ticket: false } }).wrapper)).toBe(false)
    expect(checked(mountDialog({ config: { ticketSession: false }, choice: { ticket: true } }).wrapper)).toBe(true)
  })

  it('hält Ticket und Bug getrennt', () => {
    const choice = { ticket: true, bug: false }
    expect(checked(mountDialog({ choice }).wrapper)).toBe(true)
    expect(checked(mountDialog({ choice, bug: true }).wrapper)).toBe(false)
  })

  it('merkt sich die Wahl erst beim Anlegen, für alle Fenster', async () => {
    const { wrapper, api } = mountDialog({ config: { ticketSession: true } })
    await titleInput(wrapper).setValue('Ohne')
    await startBox(wrapper).setValue(false)
    expect(api.settings.set).not.toHaveBeenCalled()
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'workflowTicketSession', value: false })
    expect(useWorkflowDialogsStore().sessionDefault('ticket')).toBe(false)
    wrapper.unmount()
  })

  it('merkt beim Abbrechen nichts', async () => {
    const { wrapper, api } = mountDialog({ config: { ticketSession: true } })
    await startBox(wrapper).setValue(false)
    await wrapper.get('button.quiet:not(.close)').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(useWorkflowDialogsStore().sessionDefault('ticket')).toBe(true)
    wrapper.unmount()
  })

  it('merkt beim Abbrechen eines Bugs nichts', async () => {
    const { wrapper, api } = mountDialog({ bug: true, choice: { bug: true } })
    await startBox(wrapper).setValue(false)
    await wrapper
      .findAll('button')
      .find((one) => one.text().startsWith('Abbrechen'))!
      .trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(useWorkflowDialogsStore().sessionDefault('bug')).toBe(true)
    wrapper.unmount()
  })

  it('Esc in der Auswahl der Vorlage führt zurück in „Neues Ticket“, der Titel bleibt (session-templates/05)', async () => {
    const { wrapper } = mountDialog({ config: { ticketSession: true } })
    await titleInput(wrapper).setValue('Direkt')
    await wrapper.get('button.arrow').trigger('click')
    await wrapper.get('dialog.template-picker').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('dialog.template-picker').exists()).toBe(false)
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.get('h1').text()).toBe('Neues Ticket')
    expect((titleInput(wrapper).element as HTMLInputElement).value).toBe('Direkt')
    wrapper.unmount()
  })

  it('merkt die Wahl eines Bugs getrennt', async () => {
    const { wrapper, api } = mountDialog({ bug: true, choice: { bug: true } })
    await titleInput(wrapper).setValue('Bug ohne Session')
    await wrapper.get('textarea').setValue('Etwas.')
    await startBox(wrapper).setValue(false)
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'workflowBugSession', value: false })
    wrapper.unmount()
  })

  it('nennt mit Haken die Standard-Vorlage im Knopf, startet aber erst über das Anlegen', async () => {
    const { wrapper, opened } = mountDialog({ config: { ticketSession: true } })
    await titleInput(wrapper).setValue('Hintergrund')
    expect(submit(wrapper).text()).toMatch(/^Anlegen \+ Ticket bearbeiten/)
    expect(submit(wrapper).attributes('title')).toContain('Alt+Klick: mit Optionen')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(opened.mock.calls[0]![2]).toMatchObject({ entry: 'new-ticket', choice: undefined })
    wrapper.unmount()
  })

  it('öffnet mit Alt+Klick den Dialog „Neue Session“ statt zu starten (Vorlage mit Optionen)', async () => {
    const { wrapper, opened } = mountDialog({ config: { ticketSession: true } })
    await titleInput(wrapper).setValue('Hintergrund')
    await submit(wrapper).trigger('click', { altKey: true })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(opened.mock.calls[0]![2]).toMatchObject({ choice: { withOptions: true } })
    wrapper.unmount()
  })

  it('übernimmt eine Wahl aus der Auswahl der Vorlage beim Anlegen', async () => {
    const { wrapper, opened } = mountDialog({ config: { ticketSession: true } })
    await titleInput(wrapper).setValue('Hintergrund')
    await wrapper.get('button.arrow').trigger('click')
    expect(wrapper.get('dialog.template-picker').text()).toContain('Für das neue Ticket')
    await wrapper.get('dialog.template-picker form').trigger('submit')
    await settle()
    expect(opened.mock.calls[0]![2]).toMatchObject({
      entry: 'new-ticket',
      choice: { template: { id: expect.any(String) } }
    })
    wrapper.unmount()
  })
})

describe('NewTicketDialog: Bug', () => {
  const field = (wrapper: Wrapper, caption: string) =>
    wrapper
      .findAll('label.field')
      .find((l) => l.get('.caption').text().startsWith(caption))!
      .get('textarea')

  it('zeigt die Felder eines Bugs und keinen Typ', () => {
    const { wrapper } = mountDialog({ bug: true, choice: { bug: false } })
    expect(wrapper.get('h1').text()).toBe('Neuer Bug')
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.findAll('textarea')).toHaveLength(3)
    expect(submit(wrapper).text()).toMatch(/^Bug anlegen/)
    wrapper.unmount()
  })

  it('verlangt „Was passiert“; Erwartet und Schritte sind optional', async () => {
    const { wrapper } = mountDialog({ bug: true })
    await titleInput(wrapper).setValue('Absturz')
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.get('#new-ticket-missing').text()).toBe('Noch leer: Was passiert')
    await field(wrapper, 'Was passiert').setValue('Die App stürzt ab.')
    expect(submit(wrapper).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('schickt Typ bug mit den Abschnitten', async () => {
    const { wrapper, api } = mountDialog({ bug: true })
    await titleInput(wrapper).setValue('Absturz')
    await field(wrapper, 'Was passiert').setValue('Die App stürzt ab.')
    await field(wrapper, 'Was passieren sollte').setValue('Die Datei öffnet sich.')
    await field(wrapper, 'Schritte zum Nachstellen').setValue('1. Datei öffnen')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.createTicket).toHaveBeenCalledWith({
      feature: 'alpha',
      title: 'Absturz',
      type: 'bug',
      description: 'Die App stürzt ab.',
      bug: { actual: 'Die App stürzt ab.', expected: 'Die Datei öffnet sich.', steps: '1. Datei öffnen' }
    })
    wrapper.unmount()
  })
})
