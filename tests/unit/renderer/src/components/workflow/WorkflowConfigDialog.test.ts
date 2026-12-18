import { describe, expect, it, vi } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { RootProblem, WorkflowConfig } from '@src/shared/workflow/model'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { seedWorkflow, settle } from './test-support'
import WorkflowConfigDialog from '@src/renderer/src/components/workflow/WorkflowConfigDialog.vue'

interface Options {
  checkRoot?: (relative: string) => Promise<RootProblem | null>
  saveConfig?: (input: { config: WorkflowConfig }) => Promise<unknown>
  tickets?: Parameters<typeof ticket>[0][]
}

async function mountDialog({ checkRoot, saveConfig, tickets = [] }: Options = {}) {
  const seeded = seedWorkflow({ snapshot: { tickets: tickets.map((fields) => ticket(fields)) } })
  const notice = vi.spyOn(useNoticesStore(seeded.pinia), 'showNotice').mockImplementation(() => undefined)
  const mounted = mountWithApp(WorkflowConfigDialog, {
    pinia: seeded.pinia,
    api: {
      app: { environment: () => Promise.resolve({ name: 'Umgebung' } as never) },
      // Ohne Zustimmung zur Vorbereitung; ohne Antwort schrieb jeder Fall einen TypeError auf stderr.
      git: { setupApproval: () => Promise.resolve({}) },
      workflow: {
        checkRoot: checkRoot ?? (() => Promise.resolve(null)),
        saveConfig: (saveConfig ??
          ((input: { config: WorkflowConfig }) =>
            Promise.resolve({ kind: 'saved', state: { config: input.config, source: 'local' } }))) as never
      }
    },
    attach: true
  })
  await settle()
  return { ...mounted, ...seeded, notice }
}

type Mounted = Awaited<ReturnType<typeof mountDialog>>
type Wrapper = Mounted['wrapper']
const rows = (wrapper: Wrapper) => wrapper.findAll('li.column-row')
const rootInput = (wrapper: Wrapper) => wrapper.get('#workflow-root')
const rootState = (wrapper: Wrapper) => wrapper.get('#workflow-root-state').text()
const save = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')
const named = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text().startsWith(text))

async function typeRoot(wrapper: Wrapper, value: string): Promise<void> {
  await rootInput(wrapper).setValue(value)
  await settle()
}

describe('WorkflowConfigDialog: Spalten', () => {
  it('zeigt die sechs Spalten mit Kennung und nennt die Abschlussspalte mit Grund', async () => {
    const { wrapper } = await mountDialog()
    expect(rows(wrapper)).toHaveLength(6)
    expect(rows(wrapper).map((row) => row.get('.column-id').text())).toEqual([
      'inbox',
      'clarify',
      'ready',
      'build',
      'verify',
      'closed'
    ])
    expect(rows(wrapper)[5]!.text()).toContain('Abschlussspalte')
    expect(rows(wrapper)[0]!.find('.keep-reason').exists()).toBe(false)
    wrapper.unmount()
  })

  it('sperrt „Entfernen“ der Abschlussspalte per aria-disabled, nicht disabled: Die Tastatur erreicht den Knopf', async () => {
    const { wrapper } = await mountDialog()
    const remove = rows(wrapper)[5]!.get('button.remove')
    expect(remove.attributes('aria-disabled')).toBe('true')
    expect(remove.attributes('disabled')).toBeUndefined()
    expect(remove.attributes('aria-label')).toBe('Geschlossen bleibt: Hier stehen die geschlossenen Tickets.')
    await remove.trigger('click')
    expect(rows(wrapper)).toHaveLength(6)
    wrapper.unmount()
  })

  it('entfernt eine freie Spalte', async () => {
    const { wrapper } = await mountDialog()
    const remove = rows(wrapper)[1]!.get('button.remove')
    expect(remove.attributes('aria-disabled')).toBe('false')
    expect(remove.attributes('aria-label')).toBe('Klären entfernen')
    await remove.trigger('click')
    expect(rows(wrapper).map((row) => row.get('.column-id').text())).not.toContain('clarify')
    wrapper.unmount()
  })

  it('lässt eine Spalte mit offenen Tickets stehen und sagt warum', async () => {
    const { wrapper } = await mountDialog({ tickets: [{ status: 'ready-for-agent', stage: 'ready' }] })
    const row = rows(wrapper)[2]!
    expect(row.text()).toContain('hat Tickets')
    expect(row.get('button.remove').attributes('aria-label')).toBe(
      'Bereit bleibt: Offene Tickets stehen per stage in dieser Spalte.'
    )
    await row.get('button.remove').trigger('click')
    expect(rows(wrapper)).toHaveLength(6)
    wrapper.unmount()
  })

  it('benennt, verschiebt und fügt Spalten hinzu', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.get('input[aria-label="Name der Spalte 4"]').setValue('Umsetzen')
    expect(rows(wrapper)[3]!.get('input').element).toHaveProperty('value', 'Umsetzen')
    await rows(wrapper)[3]!.get('button[aria-label="Umsetzen nach rechts"]').trigger('click')
    expect(
      rows(wrapper)
        .map((row) => row.get('.column-id').text())
        .slice(3, 5)
    ).toEqual(['verify', 'build'])
    expect(rows(wrapper)[0]!.get('button[aria-label="Eingang nach links"]').attributes('disabled')).toBeDefined()
    await wrapper.get('button.add-column').trigger('click')
    expect(rows(wrapper)).toHaveLength(7)
    expect(rows(wrapper)[5]!.get('input').element).toHaveProperty('value', 'Neue Spalte')
    expect(wrapper.get('.column-count').text()).toBe('7 von 12 Spalten')
    wrapper.unmount()
  })

  it('sperrt „Spalte hinzufügen“ bei zwölf Spalten', async () => {
    const { wrapper } = await mountDialog()
    for (let index = 0; index < 6; index++) await wrapper.get('button.add-column').trigger('click')
    expect(rows(wrapper)).toHaveLength(12)
    expect(wrapper.get('button.add-column').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('WorkflowConfigDialog: Basisordner', () => {
  it('sagt „ungültig“ ohne Anfrage, „gibt es nicht“ mit Hinweis, „gefunden“', async () => {
    const checkRoot = vi.fn((relative: string): Promise<RootProblem | null> =>
      Promise.resolve(relative === 'docs/fehlt' ? 'missing' : null)
    )
    const { wrapper } = await mountDialog({ checkRoot })
    expect(rootState(wrapper)).toContain('Ordner gefunden.')
    checkRoot.mockClear()

    await typeRoot(wrapper, '../außen')
    expect(rootState(wrapper)).toContain('ungültig')
    expect(wrapper.get('#workflow-root-state').classes()).toContain('error')
    expect(rootInput(wrapper).attributes('aria-invalid')).toBe('true')
    expect(checkRoot).not.toHaveBeenCalled()
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.get('.footer-note').text()).toBe('Prüf den Basisordner, um zu speichern.')

    await typeRoot(wrapper, 'docs/fehlt')
    expect(rootState(wrapper)).toContain('gibt es nicht')
    expect(rootState(wrapper)).toContain('„Neues Feature“ legt ihn an.')
    // Einen fehlenden Ordner legt „Neues Feature“ an: Speichern geht trotzdem.
    expect(save(wrapper).attributes('disabled')).toBeUndefined()

    await typeRoot(wrapper, 'docs/features')
    expect(rootState(wrapper)).toContain('Ordner gefunden.')
    expect(checkRoot).toHaveBeenLastCalledWith('docs/features')
    expect(wrapper.find('.footer-note').exists()).toBe(false)
    wrapper.unmount()
  })

  it('meldet einen Fehler der Prüfung als nicht lesbar und lässt eine alte Antwort nicht gewinnen', async () => {
    let slow: (value: RootProblem | null) => void = () => undefined
    const checkRoot = vi.fn((relative: string) =>
      relative === 'langsam' ? new Promise<RootProblem | null>((resolve) => (slow = resolve)) : Promise.resolve(null)
    )
    const { wrapper } = await mountDialog({ checkRoot })
    await rootInput(wrapper).setValue('langsam')
    await rootInput(wrapper).setValue('schnell')
    await settle()
    slow('not-folder')
    await settle()
    expect(rootState(wrapper)).toContain('Ordner gefunden.')

    const failing = await mountDialog({ checkRoot: () => Promise.reject(new Error('x')) })
    expect(failing.wrapper.get('#workflow-root-state').classes()).toContain('error')
    wrapper.unmount()
    failing.wrapper.unmount()
  })
})

describe('WorkflowConfigDialog: Speichern', () => {
  it('nur die Voreinstellung der Worktrees geändert: Speichern schreibt sie, Schließen fragt erst (worktree-management/05)', async () => {
    const { wrapper, api } = await mountDialog()
    await wrapper.get('.worktree-default').setValue(true)
    await wrapper.get('button.close').trigger('click')
    expect(wrapper.emitted('close')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(api.workflow.saveConfig.mock.calls[0]![0].config).toMatchObject({
      worktreeDefault: true,
      worktreeLocation: ''
    })
    wrapper.unmount()
  })

  it('speichert Basisordner, Spaltennamen und die Haken für den Session-Start', async () => {
    const { wrapper, api, notice } = await mountDialog()
    await typeRoot(wrapper, ' docs/features/ ')
    await wrapper.get('input[aria-label="Name der Spalte 4"]').setValue('Umsetzen')
    const boxes = wrapper.findAll('.toggle input')
    expect(boxes).toHaveLength(3)
    await boxes[0]!.setValue(false)
    await boxes[1]!.setValue(false)
    // Voreinstellung und Ort der Worktrees (worktree-management/05): ab Werk aus und leer.
    expect((boxes[2]!.element as HTMLInputElement).checked).toBe(false)
    await wrapper.get('.worktree-default').setValue(true)
    await wrapper.get('.worktree-location').setValue('../trees')
    expect(wrapper.findAll('#workflow-panel-workflow textarea')).toHaveLength(0)
    await wrapper.get('form').trigger('submit')
    await settle()
    const saved = api.workflow.saveConfig.mock.calls[0]![0].config
    expect(saved.root).toBe('docs/features')
    expect(saved.columns[3]!.title).toBe('Umsetzen')
    expect([saved.ticketSession, saved.featureSession]).toEqual([false, false])
    expect([saved.worktreeDefault, saved.worktreeLocation]).toEqual([true, '../trees'])
    expect(notice).toHaveBeenCalledWith('Workflow-Einstellungen gespeichert.')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('sperrt Speichern mit einer unbenannten Spalte und sagt warum', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('  ')
    expect(save(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.get('.footer-note').text()).toBe('Jede Spalte braucht einen Namen.')
    wrapper.unmount()
  })

  it('zeigt einen abgewiesenen Ordner am Feld', async () => {
    const { wrapper } = await mountDialog({
      saveConfig: () => Promise.resolve({ kind: 'invalid', problem: 'outside' })
    })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(rootInput(wrapper).attributes('aria-invalid')).toBe('true')
    wrapper.unmount()
  })

  it('zeigt einen Fehler im Fuß und bleibt offen', async () => {
    const { wrapper } = await mountDialog({
      saveConfig: () => Promise.resolve({ kind: 'failed', reason: 'no-space', entry: '.minimap/workflow.json' })
    })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.footer-note.error').text()).toContain('Es ist kein Speicherplatz mehr frei.')
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })

  it('zeigt einen geworfenen Fehler lesbar', async () => {
    const { wrapper } = await mountDialog({ saveConfig: () => Promise.reject(new Error('Verbindung weg')) })
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(wrapper.get('.footer-note.error').text()).toContain('Verbindung weg')
    wrapper.unmount()
  })
})

describe('WorkflowConfigDialog: Schließen und Reiter', () => {
  it('schließt ohne Änderung gleich', async () => {
    const { wrapper } = await mountDialog()
    await named(wrapper, 'Abbrechen')!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('fragt bei geändertem Entwurf erst nach und verwirft auf „Verwerfen“', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
    await settle()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.get('.discard-question').text()).toBe('Änderungen verwerfen?')
    await named(wrapper, 'Weiter bearbeiten')!.trigger('click')
    expect(wrapper.find('.discard-question').exists()).toBe(false)
    await named(wrapper, 'Abbrechen')!.trigger('click')
    await named(wrapper, 'Verwerfen')!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('speichert nach einer Änderung der Epics von außen und „Weiter bearbeiten“ die aktuellen Epics, nicht die alten (workflow-board/50)', async () => {
    const saveConfig = vi.fn((input: { config: WorkflowConfig }) =>
      Promise.resolve({ kind: 'saved', state: { config: input.config, source: 'local' } })
    )
    const { wrapper, workflow } = await mountDialog({ saveConfig })
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    const fresh = [{ id: 'farm', title: 'Farm', description: '' }]
    workflow.config = { ...workflow.config!, epics: fresh }
    await settle()
    // Nur die Epics änderten sich: kein Streit, der Entwurf bleibt.
    expect(wrapper.find('.discard-question').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(saveConfig).toHaveBeenCalledTimes(1)
    expect(saveConfig.mock.calls[0]![0].config.epics).toEqual(fresh)
    expect(saveConfig.mock.calls[0]![0].config.columns[1]!.title).toBe('Anders')
    wrapper.unmount()
  })

  it('zählt eine Änderung nur der Epics nicht als Änderung des Entwurfs (workflow-board/50)', async () => {
    const { wrapper, workflow } = await mountDialog()
    workflow.config = { ...workflow.config!, epics: [{ id: 'farm', title: 'Farm', description: '' }] }
    await settle()
    await named(wrapper, 'Abbrechen')!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('wechselt die Reiter mit Pfeiltasten, Pos1 und Ende und zeigt je einen Bereich', async () => {
    const { wrapper } = await mountDialog()
    const tabs = () => wrapper.findAll('[role="tab"]')
    expect(tabs().map((tab) => [tab.text(), tab.attributes('aria-selected')])).toEqual([
      ['Workflow', 'true'],
      ['Vorlagen', 'false']
    ])
    expect(wrapper.get('#workflow-panel-templates').attributes('style')).toContain('display: none')
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    expect(tabs().map((tab) => tab.attributes('aria-selected'))).toEqual(['false', 'true'])
    expect(wrapper.get('#workflow-panel-workflow').attributes('style')).toContain('display: none')
    expect(wrapper.get('#workflow-panel-templates').attributes('style') ?? '').not.toContain('display: none')
    expect(document.activeElement?.id).toBe('workflow-tab-templates')
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'Home' })
    expect(tabs()[0]!.attributes('aria-selected')).toBe('true')
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'End' })
    expect(tabs()[1]!.attributes('aria-selected')).toBe('true')
    wrapper.unmount()
  })

  it('zeigt im Reiter „Vorlagen“ den Fuß dieses Reiters', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.findAll('[role="tab"]')[1]!.trigger('click')
    expect(named(wrapper, 'Schließen')).toBeDefined()
    expect(named(wrapper, 'Speichern')).toBeUndefined()
    expect(wrapper.get('button[type="submit"]').text()).toMatch(/gespeichert|speichern/i)
    wrapper.unmount()
  })
})
