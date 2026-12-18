import { describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { useConfigDraft, type ConfigDraftServices } from '@src/renderer/src/composables/use-config-draft'
import { m } from '@src/renderer/src/composables/use-i18n'
import type { RootProblem, WorkflowConfig } from '@src/shared/workflow/model'
import { config } from '../components/workflow/workflow-fixture'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

/** Bis die Prüfung des Ordners und alle Rückrufe durch sind. */
const settled = () => new Promise((done) => setTimeout(done, 0))

function setup(start: WorkflowConfig = config) {
  const stored = shallowRef<WorkflowConfig | undefined>(start)
  const services = {
    config: () => stored.value,
    stages: () => ['build'],
    checkRoot: vi.fn(async (): Promise<RootProblem | undefined> => undefined),
    saveConfig: vi.fn(async () => ({ kind: 'saved' }) as const),
    saved: vi.fn(),
    close: vi.fn()
  }
  const form = useConfigDraft(services as unknown as ConfigDraftServices)
  return { form, services, stored }
}

const renamed = (from: WorkflowConfig, title: string): WorkflowConfig => ({
  ...from,
  columns: from.columns.map((column, index) => (index === 0 ? { ...column, title } : column))
})

describe('useConfigDraft (Workflow konfigurieren)', () => {
  it('ändert eine Kopie; erst Speichern schreibt, meldet sich und schließt', async () => {
    const { form, services } = setup()
    await settled()
    expect(form.draft.value).not.toBe(config)
    form.change(renamed(form.draft.value!, 'Ganz anders'))
    expect(form.dirty.value).toBe(true)
    await form.save()
    expect(services.saveConfig).toHaveBeenCalledWith(expect.objectContaining({ root: config.root }))
    expect(services.saved).toHaveBeenCalledWith(m().workflow.config.saved)
    expect(services.close).toHaveBeenCalled()
  })

  it('ein neuer Stand lädt einen unveränderten Entwurf still neu, ein geänderter fragt', async () => {
    const quiet = setup()
    quiet.stored.value = renamed(config, 'Von außen')
    await nextTick()
    expect(quiet.form.draft.value?.columns[0]?.title).toBe('Von außen')
    expect(quiet.form.conflict.value).toBeUndefined()

    const { form, stored } = setup()
    form.change(renamed(config, 'Meins'))
    stored.value = renamed(config, 'Von außen')
    await nextTick()
    expect(form.conflict.value).toBe('outside')
    form.keepEditing()
    expect(form.conflict.value).toBeUndefined()
    expect(form.draft.value?.columns[0]?.title).toBe('Meins')
    stored.value = renamed(config, 'Noch einmal')
    await nextTick()
    form.reload()
    expect(form.draft.value?.columns[0]?.title).toBe('Noch einmal')
    expect(form.dirty.value).toBe(false)
  })

  it('nur die letzte Prüfung des Ordners zählt; bis dahin geht Speichern nicht', async () => {
    const { form, services } = setup()
    await settled()
    const first = deferred<RootProblem | undefined>()
    const second = deferred<RootProblem | undefined>()
    services.checkRoot.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    form.change({ ...form.draft.value!, root: 'alt' })
    await nextTick()
    form.change({ ...form.draft.value!, root: 'neu' })
    await nextTick()
    expect(form.valid.value).toBe(false)
    second.resolve(undefined)
    await settled()
    first.resolve('unreadable')
    await settled()
    expect(form.rootProblem.value).toBeUndefined()
    expect(form.valid.value).toBe(true)
  })

  it('ein ungültiger Ordner hält das Speichern auf und steht neben dem Knopf', async () => {
    const { form, services } = setup()
    form.change({ ...form.draft.value!, root: '../draußen' })
    await settled()
    expect(form.rootError.value).toBe(true)
    expect(form.note.value).toBeTruthy()
    await form.save()
    expect(services.saveConfig).not.toHaveBeenCalled()
  })

  it('bemerkt Speichern einen neuen Stand, bleibt der Entwurf und der Dialog fragt; ein Fehler steht im Fuß', async () => {
    const { form, services } = setup()
    await settled()
    services.saveConfig.mockResolvedValueOnce({ kind: 'changed', message: 'x' } as never)
    await form.save()
    expect(form.conflict.value).toBe('save')
    expect(services.close).not.toHaveBeenCalled()
    services.saveConfig.mockRejectedValueOnce(new Error('voll'))
    await form.save()
    expect(form.note.value?.text).toContain('voll')
    expect(form.busy.value).toBe(false)
  })

  it('eine neue Spalte kommt in den Entwurf und nimmt die Frage beim Schließen zurück', async () => {
    const { form } = setup()
    form.confirming.value = true
    const before = form.draft.value!.columns.length
    form.addColumn()
    expect(form.draft.value!.columns.length).toBe(before + 1)
    expect(form.confirming.value).toBe(false)
  })
})
