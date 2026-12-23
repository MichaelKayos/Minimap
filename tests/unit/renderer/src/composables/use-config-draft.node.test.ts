import { describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { useConfigDraft, type ConfigDraftServices } from '@src/renderer/src/composables/use-config-draft'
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
    // Wie der Store: Der geschriebene Stand gilt sofort als neuer Stand.
    updateConfig: vi.fn(async (build: (current: WorkflowConfig | undefined) => WorkflowConfig) => {
      stored.value = build(stored.value)
      return { kind: 'saved' } as const
    })
  }
  const form = useConfigDraft(services as unknown as ConfigDraftServices)
  return { form, services, stored }
}

const renamed = (from: WorkflowConfig, title: string): WorkflowConfig => ({
  ...from,
  columns: from.columns.map((column, index) => (index === 0 ? { ...column, title } : column))
})

describe('useConfigDraft (Workflow › Board, app-rahmen/90)', () => {
  it('ändert eine Kopie; Speichern schreibt sie, danach gilt sie als Stand, ohne Konflikt mit sich selbst', async () => {
    const { form, services, stored } = setup()
    await settled()
    expect(form.draft.value).not.toBe(config)
    form.change(renamed(form.draft.value!, 'Ganz anders'))
    expect(form.dirty.value).toBe(true)
    await form.save()
    await nextTick()
    expect(services.updateConfig).toHaveBeenCalledOnce()
    expect(stored.value?.root).toBe(config.root)
    expect(form.conflict.value).toBeUndefined()
    expect(form.dirty.value).toBe(false)
  })

  it('was während des Schreibens getippt wird, bleibt und kommt mit dem nächsten Schreiben, ohne Konflikt', async () => {
    const { form, services, stored } = setup()
    await settled()
    const pending = deferred<{ kind: 'saved' }>()
    services.updateConfig.mockImplementationOnce(
      async (build: (current: WorkflowConfig | undefined) => WorkflowConfig) => {
        await pending.promise
        stored.value = build(stored.value)
        return { kind: 'saved' } as const
      }
    )
    form.change(renamed(form.draft.value!, 'Erst'))
    const first = form.save()
    form.change(renamed(form.draft.value!, 'Dann'))
    // Ein Schreiben läuft: Dieses folgt ihm.
    await form.save()
    pending.resolve({ kind: 'saved' })
    await first
    await nextTick()
    expect(services.updateConfig).toHaveBeenCalledTimes(2)
    expect(stored.value!.columns[0]!.title).toBe('Dann')
    expect(form.draft.value?.columns[0]?.title).toBe('Dann')
    expect(form.conflict.value).toBeUndefined()
    expect(form.dirty.value).toBe(false)
  })

  it('kommt die Konfiguration erst nach dem Einhängen, beginnt der Entwurf mit ihr', async () => {
    const stored = shallowRef<WorkflowConfig | undefined>()
    const form = useConfigDraft({ ...setup().services, config: () => stored.value })
    expect(form.draft.value).toBeUndefined()
    stored.value = config
    await nextTick()
    expect(form.draft.value?.columns).toEqual(config.columns)
    expect(form.dirty.value).toBe(false)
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

  it('solange die Wahl offen ist, schreibt Speichern nichts, auch nicht beim Verlassen', async () => {
    const { form, services, stored } = setup()
    await settled()
    form.change(renamed(config, 'Meins'))
    stored.value = renamed(config, 'Von außen')
    await nextTick()
    await form.save()
    await form.save(true)
    expect(services.updateConfig).not.toHaveBeenCalled()
    expect(form.conflict.value).toBe('outside')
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
    await form.save()
    expect(services.updateConfig).not.toHaveBeenCalled()
    second.resolve(undefined)
    await settled()
    first.resolve('unreadable')
    await settled()
    expect(form.rootProblem.value).toBeUndefined()
    expect(form.valid.value).toBe(true)
  })

  it('ein ungültiger Ordner hält das Speichern auf', async () => {
    const { form, services } = setup()
    form.change({ ...form.draft.value!, root: '../draußen' })
    await settled()
    expect(form.rootError.value).toBe(true)
    await form.save()
    await form.save(true)
    expect(services.updateConfig).not.toHaveBeenCalled()
  })

  it('bemerkt Speichern einen neuen Stand, bleibt der Entwurf und der Abschnitt fragt; ein Fehler steht als Fehler', async () => {
    const { form, services } = setup()
    await settled()
    form.change(renamed(form.draft.value!, 'Meins'))
    services.updateConfig.mockResolvedValueOnce({ kind: 'changed', message: 'x' } as never)
    await form.save()
    expect(form.conflict.value).toBe('save')
    form.keepEditing()
    services.updateConfig.mockRejectedValueOnce(new Error('voll'))
    await form.save()
    expect(form.failure.value).toContain('voll')
    expect(form.busy.value).toBe(false)
  })

  it('eine neue Spalte kommt in den Entwurf', () => {
    const { form } = setup()
    const before = form.draft.value!.columns.length
    form.addColumn()
    expect(form.draft.value!.columns.length).toBe(before + 1)
  })
})
