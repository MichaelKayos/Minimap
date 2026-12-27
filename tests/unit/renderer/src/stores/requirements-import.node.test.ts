import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi } from '../../../fake-api'
import { useFakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { defaultImportFields } from '@src/shared/workflow/import/mapping'
import { settingDefaults } from '@src/shared/settings'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useRequirementsImportStore } from '@src/renderer/src/stores/requirements-import'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { chosenSource, importMapping, importPreview, importSurvey } from '../workflow/requirements-import.testutil'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const folder = 'C:/Projekte/Nordlicht'

const survey = importSurvey
const mapping = importMapping
const preview = importPreview()
const chosen = chosenSource

let api: FakeApi
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { path: folder, name: 'Nordlicht' }
  api.workflowImport.choose.mockResolvedValue(chosen)
})

/** Eine Quelle gewählt und die Vorschau gerechnet. */
async function previewed() {
  const store = useRequirementsImportStore()
  await store.choose()
  api.workflowImport.preview.mockResolvedValue(preview)
  await store.preview()
  return store
}

describe('Ablauf „Anforderungen importieren“ (workflow-board/62)', () => {
  it('liest die gewählte Quelle: Name, Übersicht und Vorbelegung, Typen und Status zugeordnet', async () => {
    const store = useRequirementsImportStore()
    const choosing = store.choose()
    expect(store.view.phase).toEqual({ kind: 'reading' })
    await choosing
    expect(store.view.phase).toEqual({ kind: 'mapping' })
    expect(store.view.source).toEqual({ name: 'Anforderungen', files: 4, skipped: [] })
    expect(store.view.mapping).toEqual(mapping())
    expect(store.view.fieldsOpen).toBe(false)
  })

  it('bleibt nach Abbruch im Ordnerdialog, wie es war, und nennt andere Gründe als Wort', async () => {
    const store = useRequirementsImportStore()
    api.workflowImport.choose.mockResolvedValue({ reason: 'cancelled' })
    await store.choose()
    expect(store.view.phase).toEqual({ kind: 'choose' })
    expect(store.view.refusal).toBeNull()
    api.workflowImport.choose.mockResolvedValue({ reason: 'overlaps' })
    await store.choose()
    expect(store.view.refusal).toBe('overlaps')
  })

  it('öffnet die Felder, wenn kein Typ gefunden wurde', async () => {
    api.workflowImport.choose.mockResolvedValue({
      ...chosen,
      survey: { ...survey(), withoutType: 4, types: [] },
      mapping: { ...mapping(), types: {}, statuses: {} }
    })
    const store = useRequirementsImportStore()
    await store.choose()
    expect(store.view.fieldsOpen).toBe(true)
  })

  it('zählt nach einer Feldänderung neu und behält die Wahl für Typen, die es noch gibt', async () => {
    const store = useRequirementsImportStore()
    await store.choose()
    store.setLevel('PBI', 'skip')
    const fields = { ...defaultImportFields, type: 'kind' }
    api.workflowImport.survey.mockResolvedValue({ survey: survey(fields), mapping: mapping(fields) })
    await store.setField('type', ' kind ')
    expect(api.workflowImport.survey).toHaveBeenCalledWith({ token: 't1', fields })
    expect(store.view.mapping?.fields).toEqual(fields)
    expect(store.view.mapping?.types['PBI']).toEqual({ level: 'skip' })
    expect(store.view.pending).toBe(false)
  })

  it('fragt bei leerem Feldnamen nicht', async () => {
    const store = useRequirementsImportStore()
    await store.choose()
    await store.setField('type', '  ')
    expect(api.workflowImport.survey).not.toHaveBeenCalled()
  })

  it('verwirft die Vorschau bei jeder Änderung; „Importieren“ ist dann aus', async () => {
    const store = await previewed()
    expect(store.view.preview).toEqual(preview)
    store.setStatus('Done', 'wontfix')
    expect(store.view.preview).toBeNull()
    expect(store.view.mapping?.statuses['Done']).toBe('wontfix')
    await store.preview()
    store.setTicketType('PBI', 'bug')
    expect(store.view.preview).toBeNull()
    await store.preview()
    store.setLevel('Feature', 'skip')
    expect(store.view.preview).toBeNull()
  })

  it('geht mit unbekanntem Token zurück zur Wahl der Quelle', async () => {
    const store = useRequirementsImportStore()
    await store.choose()
    api.workflowImport.preview.mockResolvedValue({ reason: 'unknown-token' })
    await store.preview()
    expect(store.view.phase).toEqual({ kind: 'choose' })
    expect(store.view.source).toBeNull()
    expect(store.view.refusal).toBe('unknown-token')
  })

  it('schreibt mit Fortschritt nur dieses Tokens und zeigt danach das Ergebnis', async () => {
    const store = await previewed()
    let finish: (value: unknown) => void = () => undefined
    api.workflowImport.run.mockReturnValue(new Promise((resolve) => (finish = resolve)) as never)
    const running = store.start()
    expect(store.view.phase).toEqual({ kind: 'writing', done: 0, total: 4 })
    api.emit('workflowImport.progress', { token: 'anderes', done: 3, total: 9 })
    api.emit('workflowImport.progress', { token: 't1', done: 2, total: 4 })
    expect(store.view.phase).toEqual({ kind: 'writing', done: 2, total: 4 })
    finish({ epics: [], created: ['.scratch/a/spec.md', '.scratch/a/issues/01-x.md'], failed: [] })
    await running
    expect(store.view.phase).toEqual({
      kind: 'done',
      result: { created: 2, epics: 0, features: 1, tickets: 1, failed: [] }
    })
    api.emit('workflowImport.progress', { token: 't1', done: 4, total: 4 })
    expect(store.view.phase.kind).toBe('done')
  })

  it('gibt den Dialog frei, wenn das Schreiben scheitert, und nennt den Grund', async () => {
    const store = await previewed()
    api.workflowImport.run.mockResolvedValue({ reason: 'busy' })
    await store.start()
    expect(store.view.phase).toEqual({ kind: 'mapping' })
    expect(store.view.refusal).toBe('busy')
    api.workflowImport.run.mockRejectedValue(new Error('weg'))
    await store.start()
    expect(store.view.phase).toEqual({ kind: 'mapping' })
    expect(store.view.refusal).toBe('write-failed')
  })

  it('verwirft Ergebnis und Fehler eines Laufs, der nach dem Schließen ankommt', async () => {
    const store = await previewed()
    let finish: (value: unknown) => void = () => undefined
    api.workflowImport.run.mockReturnValue(new Promise((resolve) => (finish = resolve)) as never)
    const running = store.start()
    store.reset()
    finish({ epics: [], created: ['.scratch/a/spec.md'], failed: [] })
    await running
    expect(store.view.phase).toEqual({ kind: 'choose' })

    const again = await previewed()
    let fail: (error: unknown) => void = () => undefined
    api.workflowImport.run.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)) as never)
    const failing = again.start()
    again.reset()
    fail(new Error('weg'))
    await failing
    expect(again.view).toMatchObject({ phase: { kind: 'choose' }, refusal: null })
  })

  it('verwirft eine späte Antwort nach dem Schließen', async () => {
    const store = useRequirementsImportStore()
    let answer: (value: unknown) => void = () => undefined
    api.workflowImport.choose.mockReturnValue(new Promise((resolve) => (answer = resolve)) as never)
    const choosing = store.choose()
    store.reset()
    answer(chosen)
    await choosing
    expect(store.view.source).toBeNull()
    expect(store.view.phase).toEqual({ kind: 'choose' })
  })
})

describe('Zuordnung je Ordner merken (Spec Entscheidung 11)', () => {
  it('merkt die Zuordnung der Vorschau je Ordner in den Einstellungen', async () => {
    await previewed()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'requirementsImport', value: { [folder]: mapping() } })
  })

  it('belegt beim nächsten Öffnen mit gemerkten Feldern, Typen und Status vor', async () => {
    const fields = { ...defaultImportFields, title: 'name' }
    api.settings.all.mockResolvedValue({
      ...settingDefaults(),
      requirementsImport: {
        [folder]: {
          fields,
          types: { PBI: { level: 'ticket', ticketType: 'bug' }, Story: { level: 'skip' } },
          statuses: { Done: 'wontfix' }
        }
      }
    })
    useSettingsStore().follow()
    await vi.waitFor(() => expect(useSettingsStore().values.requirementsImport[folder]).toBeDefined())
    api.workflowImport.survey.mockResolvedValue({ survey: survey(fields), mapping: mapping(fields) })
    const store = useRequirementsImportStore()
    await store.choose()
    expect(api.workflowImport.survey).toHaveBeenCalledWith({ token: 't1', fields })
    expect(store.view.mapping).toEqual({
      fields,
      types: { PBI: { level: 'ticket', ticketType: 'bug' }, Feature: { level: 'feature' } },
      statuses: { Done: 'wontfix' }
    })
  })

  it('beim Schließen (reset) gibt der Store die Quelle im Hauptprozess frei', async () => {
    const store = useRequirementsImportStore()
    await store.choose()
    store.reset()
    expect(api.workflowImport.release).toHaveBeenCalledWith({ token: 't1' })
    api.workflowImport.release.mockClear()
    store.reset()
    expect(api.workflowImport.release).not.toHaveBeenCalled()
  })

  it('scheitert die Vorschau oder die Übersicht, nennt der Dialog das statt „Ordner nicht lesbar“', async () => {
    const store = useRequirementsImportStore()
    await store.choose()
    api.workflowImport.preview.mockRejectedValue(new Error('weg'))
    await store.preview()
    expect(store.view.refusal).toBe('count-failed')
    api.workflowImport.preview.mockResolvedValue({ reason: 'failed' })
    await store.preview()
    expect(store.view.refusal).toBe('count-failed')
  })
})
