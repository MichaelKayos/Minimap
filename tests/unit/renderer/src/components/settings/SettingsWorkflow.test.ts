import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import type { RootProblem, WorkflowConfig } from '@src/shared/workflow/model'
import SettingsWorkflow from '@src/renderer/src/components/settings/SettingsWorkflow.vue'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { reportError } from '@src/renderer/src/errors/report-error'
import { settingEntries } from '@src/renderer/src/settings/setting-entries'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { seedWorkflow } from '../workflow/test-support'

// Abschnitt „Workflow › Board“ der Einstellungen (app-rahmen/90): früher der Dialog „Workflow konfigurieren“.
// Nur die Frist ist unecht; `flushPromises` wartet weiter mit `setImmediate`.
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.mocked(reportError).mockClear()
})
afterEach(() => vi.useRealTimers())

interface Options {
  checkRoot?: (relative: string) => Promise<RootProblem | null>
  saveConfig?: (input: { config: WorkflowConfig }) => Promise<unknown>
  tickets?: Parameters<typeof ticket>[0][]
  /** Ohne Konfiguration des Workflows. */
  noConfig?: boolean
}

const savedAs = (input: { config: WorkflowConfig }) =>
  Promise.resolve({ kind: 'saved', state: { config: input.config, source: 'local' } })

async function mountSection({ checkRoot, saveConfig, tickets = [], noConfig }: Options = {}) {
  const seeded = seedWorkflow({ snapshot: { tickets: tickets.map((fields) => ticket(fields)) } })
  if (noConfig) seeded.workflow.config = undefined
  const notice = vi.spyOn(useNoticesStore(seeded.pinia), 'showNotice').mockImplementation(() => undefined)
  const mounted = mountWithApp(SettingsWorkflow, {
    pinia: seeded.pinia,
    api: {
      app: { environment: () => Promise.resolve({ name: 'Umgebung' } as never) },
      // Ohne Zustimmung zur Vorbereitung; ohne Antwort schrieb jeder Fall einen TypeError auf stderr.
      git: { setupApproval: () => Promise.resolve({}) },
      workflow: {
        checkRoot: checkRoot ?? (() => Promise.resolve(null)),
        saveConfig: (saveConfig ?? savedAs) as never
      }
    },
    attach: true
  })
  await flushPromises()
  return { ...mounted, ...seeded, notice }
}

type Mounted = Awaited<ReturnType<typeof mountSection>>
type Wrapper = Mounted['wrapper']
const rows = (wrapper: Wrapper) => wrapper.findAll('li.column-row')
const rootInput = (wrapper: Wrapper) => wrapper.get('input.root-input')
const rootState = (wrapper: Wrapper) => wrapper.get('#workflow-root-state').text()
const stateWord = (wrapper: Wrapper) => wrapper.find('.settings-section-state')
const named = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text().startsWith(text))
const saves = (api: Mounted['api']) => api.workflow.saveConfig.mock.calls.map(([input]) => input.config)

/** Den Pfad tippen und übernehmen, wie beim Verlassen des Feldes. */
async function commitRoot(wrapper: Wrapper, value: string): Promise<void> {
  await rootInput(wrapper).setValue(value)
  await flushPromises()
}

/** Die Frist ablaufen lassen und die Antwort des Hauptprozesses abwarten. */
async function afterDelay(): Promise<void> {
  vi.advanceTimersByTime(SAVE_DELAY_MS)
  await flushPromises()
}

describe('Workflow › Board: Zeilen der Seite (app-rahmen/90)', () => {
  it('jeder Eintrag des Filters findet seine Stelle im Abschnitt', async () => {
    const { wrapper } = await mountSection()
    const entries = settingEntries({ ...de, ...cliCallMessages.de }).filter((entry) => entry.section === 'workflow')
    expect(entries.length).toBeGreaterThan(4)
    for (const { setting } of entries) expect(wrapper.find(`[data-setting="${setting}"]`).exists(), setting).toBe(true)
    wrapper.unmount()
  })

  it('Zuordnung, Session-Start und Worktrees stehen in Zeilen, Haken rechts, ohne Hinweissätze und Tooltips', async () => {
    const { wrapper } = await mountSection()
    expect(wrapper.findAll('h2').map((one) => one.text())).toEqual([
      'Spalten und Reihenfolge 6 von 12 Spalten',
      'Status-Zuordnung',
      'Session-Start',
      'Worktrees'
    ])
    for (const control of wrapper.findAll('select, input[type="checkbox"]'))
      expect(control.element.closest('.settings-row-control')).not.toBeNull()
    for (const frame of ['.form-dialog', '.config-sections', '.hint', '.toggle-hint', '.intro', '.source-hint'])
      expect(wrapper.find(frame).exists(), frame).toBe(false)
    expect(wrapper.element.querySelectorAll('[title]:not(button)')).toHaveLength(0)
    expect(wrapper.findAll('small').filter((one) => !one.classes('root-state'))).toHaveLength(0)
    wrapper.unmount()
  })

  it('bietet in der Zuordnung offene Spalten an, für „resolved“ alle, und als Ziel „Spalte beibehalten“', async () => {
    const { wrapper } = await mountSection()
    const options = (setting: string) => wrapper.get(`[data-setting="${setting}"] select`).findAll('option')
    expect(options('mapping-fallback')).toHaveLength(5)
    expect(options('mapping-needs-triage')).toHaveLength(5)
    expect(options('mapping-resolved')).toHaveLength(6)
    expect(wrapper.get('[data-setting="mapping-needs-triage"]').text()).toContain('needs-triage')
    expect(options('session-target')[0]!.text()).toBe('Spalte beibehalten')
    expect(options('session-target')).toHaveLength(6)
    wrapper.unmount()
  })

  it('„Ordner gefunden“ steht als Wort unter dem Pfad in der Klasse mit 12 px', async () => {
    const { wrapper } = await mountSection()
    const state = wrapper.get('small#workflow-root-state')
    expect(state.classes()).toEqual(expect.arrayContaining(['root-state', 'ok']))
    expect(state.text()).toBe('Ordner gefunden.')
    wrapper.unmount()
  })
})

describe('Workflow › Board: Spalten', () => {
  it('zeigt die sechs Spalten mit Kennung und nennt die Abschlussspalte mit Grund', async () => {
    const { wrapper } = await mountSection()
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
    const { wrapper } = await mountSection()
    const remove = rows(wrapper)[5]!.get('button.remove')
    expect(remove.attributes('aria-disabled')).toBe('true')
    expect(remove.attributes('disabled')).toBeUndefined()
    expect(remove.attributes('aria-label')).toBe('Geschlossen entfernen')
    expect(remove.attributes('title')).toBe('Geschlossen entfernen')
    expect(wrapper.get(`#${remove.attributes('aria-describedby')}`).text()).toBe('Abschlussspalte')
    await remove.trigger('click')
    expect(rows(wrapper)).toHaveLength(6)
    wrapper.unmount()
  })

  it('lässt eine Spalte mit offenen Tickets stehen und sagt warum', async () => {
    const { wrapper } = await mountSection({ tickets: [{ status: 'ready-for-agent', stage: 'ready' }] })
    const row = rows(wrapper)[2]!
    expect(row.text()).toContain('hat Tickets')
    await row.get('button.remove').trigger('click')
    expect(rows(wrapper)).toHaveLength(6)
    wrapper.unmount()
  })

  it('benennt, verschiebt, entfernt und fügt Spalten hinzu, bis zwölf', async () => {
    const { wrapper } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 4"]').setValue('Umsetzen')
    await rows(wrapper)[3]!.get('button[aria-label="Umsetzen nach rechts"]').trigger('click')
    expect(
      rows(wrapper)
        .map((row) => row.get('.column-id').text())
        .slice(3, 5)
    ).toEqual(['verify', 'build'])
    await rows(wrapper)[1]!.get('button.remove').trigger('click')
    expect(rows(wrapper).map((row) => row.get('.column-id').text())).not.toContain('clarify')
    for (let index = 0; index < 7; index++) await wrapper.get('button.add-column').trigger('click')
    expect(rows(wrapper)).toHaveLength(12)
    expect(wrapper.get('.column-count').text()).toBe('12 von 12 Spalten')
    expect(wrapper.get('button.add-column').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('Workflow › Board: sofort speichern (Entscheidung 4)', () => {
  it('eine gültige Änderung schreibt nach der Frist, still, ohne Meldung', async () => {
    const { wrapper, api, notice } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 4"]').setValue('Umsetzen')
    await wrapper.get('[data-setting="session-ticket"] input').setValue(false)
    await wrapper.get('.worktree-default').setValue(true)
    await wrapper.get('.worktree-location').setValue('../trees')
    await flushPromises()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    await afterDelay()
    expect(saves(api)).toHaveLength(1)
    const saved = saves(api)[0]!
    expect(saved.columns[3]!.title).toBe('Umsetzen')
    expect(saved.ticketSession).toBe(false)
    expect([saved.worktreeDefault, saved.worktreeLocation]).toEqual([true, '../trees'])
    expect(notice).not.toHaveBeenCalled()
    expect(stateWord(wrapper).exists()).toBe(false)
    // Der eigene geschriebene Stand ist kein Konflikt.
    expect(wrapper.find('.config-notice').exists()).toBe(false)
    wrapper.unmount()
  })

  it('wer den Abschnitt vor der Frist verlässt, schreibt sofort', async () => {
    const { wrapper, api } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    wrapper.unmount()
    await flushPromises()
    expect(saves(api).map((config) => config.columns[1]!.title)).toEqual(['Anders'])
  })

  it('eine Spalte ohne Namen schreibt nichts, auch beim Verlassen nicht, und der Abschnitt sagt „Nicht gespeichert“', async () => {
    const { wrapper, api } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('  ')
    await afterDelay()
    expect(stateWord(wrapper).text()).toBe('Nicht gespeichert')
    expect(wrapper.get('input[aria-label="Name der Spalte 2"]').attributes('aria-invalid')).toBe('true')
    wrapper.unmount()
    await flushPromises()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
  })

  it('ein Fehler beim Schreiben steht als Zustandswort', async () => {
    const { wrapper } = await mountSection({
      saveConfig: () => Promise.resolve({ kind: 'failed', reason: 'no-space', entry: '.minimap/workflow.json' })
    })
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    await afterDelay()
    expect(stateWord(wrapper).classes()).toContain('error')
    expect(stateWord(wrapper).text()).toContain('Es ist kein Speicherplatz mehr frei.')
    wrapper.unmount()
  })

  it('nur die Epics änderten sich von außen: kein Konflikt, geschrieben werden die aktuellen Epics (workflow-board/50)', async () => {
    const { wrapper, api, workflow } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    const fresh = [{ id: 'farm', title: 'Farm', description: '', features: ['hof'] }]
    workflow.config = { ...workflow.config!, epics: fresh, looseFeatures: ['z', 'a'] }
    await flushPromises()
    await afterDelay()
    expect(wrapper.find('.config-notice').exists()).toBe(false)
    expect(saves(api)[0]!.epics).toEqual(fresh)
    expect(saves(api)[0]!.looseFeatures).toEqual(['z', 'a'])
    expect(saves(api)[0]!.columns[1]!.title).toBe('Anders')
    wrapper.unmount()
  })
})

describe('Workflow › Board: was beim Verlassen ungeschrieben bleibt, steht im Protokoll (Review)', () => {
  it('scheitert das Schreiben beim Verlassen, steht es einmal im Protokoll', async () => {
    const { wrapper } = await mountSection({
      saveConfig: () => Promise.resolve({ kind: 'failed', reason: 'no-space', entry: '.minimap/workflow.json' })
    })
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    wrapper.unmount()
    await flushPromises()
    expect(reportError).toHaveBeenCalledOnce()
    expect(vi.mocked(reportError).mock.calls[0]![0]).toBe('Workflow-Konfiguration speichern')
    expect(String(vi.mocked(reportError).mock.calls[0]![1])).toContain('Es ist kein Speicherplatz mehr frei.')
  })

  it('ein ungültiger Wert, der eine Änderung aufhält, steht beim Verlassen im Protokoll', async () => {
    const { wrapper } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('  ')
    await afterDelay()
    expect(reportError).not.toHaveBeenCalled()
    wrapper.unmount()
    await flushPromises()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Workflow-Konfiguration speichern', 'invalid')
  })

  it('ohne Änderung schreibt und meldet das Verlassen nichts', async () => {
    const { wrapper, api } = await mountSection()
    wrapper.unmount()
    await flushPromises()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    expect(reportError).not.toHaveBeenCalled()
  })

  it('Pfad mit Enter, sofort verlassen, während ein anderes Schreiben läuft: Der Pfad wird danach geschrieben', async () => {
    let release: () => void = () => undefined
    const saveConfig = vi.fn(
      (input: { config: WorkflowConfig }) => new Promise((resolve) => (release = () => resolve(savedAs(input))))
    )
    // Die Prüfung des neuen Pfads kommt nicht mehr an: Nur das Verlassen lässt ihn ungeprüft schreiben.
    const checkRoot = (relative: string): Promise<RootProblem | null> =>
      relative === 'docs/neu' ? new Promise(() => undefined) : Promise.resolve(null)
    const { wrapper, api } = await mountSection({ saveConfig, checkRoot })
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Anders')
    await afterDelay()
    expect(saveConfig).toHaveBeenCalledOnce()
    await rootInput(wrapper).setValue('docs/neu')
    await rootInput(wrapper).trigger('keydown', { key: 'Enter' })
    wrapper.unmount()
    release()
    await flushPromises()
    release()
    await flushPromises()
    expect(saves(api).map((config) => config.root)).toEqual(['.scratch', 'docs/neu'])
  })

  it('ohne Konfiguration des Workflows steht „Nicht geladen“ statt nur des Titels', async () => {
    const { wrapper } = await mountSection({ noConfig: true })
    expect(stateWord(wrapper).text()).toBe('Nicht geladen')
    wrapper.unmount()
  })
})

describe('Workflow › Board: Pfad im Ordner', () => {
  it('prüft und schreibt den Pfad erst beim Verlassen des Feldes oder mit Enter, nicht bei Tipp-Pausen', async () => {
    const checkRoot = vi.fn((): Promise<RootProblem | null> => Promise.resolve(null))
    const { wrapper, api } = await mountSection({ checkRoot })
    checkRoot.mockClear()
    const input = rootInput(wrapper)
    ;(input.element as HTMLInputElement).value = 'docs/fea'
    await input.trigger('input')
    await afterDelay()
    vi.advanceTimersByTime(5 * SAVE_DELAY_MS)
    await flushPromises()
    expect(checkRoot).not.toHaveBeenCalled()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()

    ;(input.element as HTMLInputElement).value = ' docs/features/ '
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(checkRoot).toHaveBeenLastCalledWith('docs/features')
    await afterDelay()
    expect(saves(api).map((config) => config.root)).toEqual(['docs/features'])
    wrapper.unmount()
  })

  it('sagt „ungültig“ ohne Anfrage und schreibt nicht, „gibt es nicht“ hält das Speichern nicht auf', async () => {
    const checkRoot = vi.fn((relative: string): Promise<RootProblem | null> =>
      Promise.resolve(relative === 'docs/fehlt' ? 'missing' : null)
    )
    const { wrapper, api } = await mountSection({ checkRoot })
    checkRoot.mockClear()

    await commitRoot(wrapper, '../außen')
    expect(rootState(wrapper)).toContain('ungültig')
    expect(wrapper.get('#workflow-root-state').classes()).toContain('error')
    expect(rootInput(wrapper).attributes('aria-invalid')).toBe('true')
    expect(checkRoot).not.toHaveBeenCalled()
    await afterDelay()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    expect(stateWord(wrapper).text()).toBe('Nicht gespeichert')

    await commitRoot(wrapper, 'docs/fehlt')
    expect(rootState(wrapper)).toContain('gibt es nicht')
    await afterDelay()
    expect(saves(api).map((config) => config.root)).toEqual(['docs/fehlt'])
    wrapper.unmount()
  })

  it('zeigt einen abgewiesenen Ordner am Feld', async () => {
    const { wrapper } = await mountSection({
      saveConfig: () => Promise.resolve({ kind: 'invalid', problem: 'outside' })
    })
    await commitRoot(wrapper, 'docs')
    await afterDelay()
    expect(rootInput(wrapper).attributes('aria-invalid')).toBe('true')
    wrapper.unmount()
  })

  it('lässt eine alte Antwort der Prüfung nicht gewinnen', async () => {
    let slow: (value: RootProblem | null) => void = () => undefined
    const checkRoot = vi.fn((relative: string) =>
      relative === 'langsam' ? new Promise<RootProblem | null>((resolve) => (slow = resolve)) : Promise.resolve(null)
    )
    const { wrapper } = await mountSection({ checkRoot })
    await commitRoot(wrapper, 'langsam')
    await commitRoot(wrapper, 'schnell')
    slow('not-folder')
    await flushPromises()
    expect(rootState(wrapper)).toContain('Ordner gefunden.')
    wrapper.unmount()
  })
})

describe('Workflow › Board: außen geänderte Konfiguration', () => {
  it('zeigt die Wahl auf der Seite; bis dahin schreibt nichts, „Neu laden“ nimmt den neuen Stand', async () => {
    const { wrapper, api, workflow } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Meins')
    workflow.config = { ...workflow.config!, fallback: 'clarify' }
    await flushPromises()
    await afterDelay()
    expect(wrapper.get('.config-notice').text()).toContain('Die Konfiguration wurde außerhalb geändert.')
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    await named(wrapper, 'Neu laden')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.config-notice').exists()).toBe(false)
    expect((wrapper.get('input[aria-label="Name der Spalte 2"]').element as HTMLInputElement).value).toBe('Kl\u00e4ren')
    wrapper.unmount()
    await flushPromises()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
  })

  it('„Weiter bearbeiten“ behält den Entwurf und schreibt ihn über den neuen Stand', async () => {
    const { wrapper, api, workflow } = await mountSection()
    await wrapper.get('input[aria-label="Name der Spalte 2"]').setValue('Meins')
    workflow.config = { ...workflow.config!, fallback: 'clarify' }
    await flushPromises()
    await named(wrapper, 'Weiter bearbeiten')!.trigger('click')
    await afterDelay()
    expect(saves(api)).toHaveLength(1)
    expect(saves(api)[0]!.columns[1]!.title).toBe('Meins')
    expect(wrapper.find('.config-notice').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ein unveränderter Entwurf lädt still neu', async () => {
    const { wrapper, workflow } = await mountSection()
    workflow.config = { ...workflow.config!, fallback: 'clarify' }
    await flushPromises()
    expect(wrapper.find('.config-notice').exists()).toBe(false)
    expect((wrapper.get('[data-setting="mapping-fallback"] select').element as HTMLSelectElement).value).toBe('clarify')
    wrapper.unmount()
  })
})
