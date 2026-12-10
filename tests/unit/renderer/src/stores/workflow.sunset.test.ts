import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfigState } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'

const reported = vi.hoisted(() => vi.fn())
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: reported }))

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const stateOf = (source: 'repo' | 'local'): WorkflowConfigState =>
  ({
    config: defaultConfig(titles, 'p', 'f', 'b'),
    source,
    hash: source === 'repo' ? 'h1' : undefined
  }) as WorkflowConfigState

let workflow: ReturnType<typeof useWorkflowStateStore>
beforeEach(() => {
  reported.mockClear()
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
})

describe('setSunset: Feature einstellen und wiederbeleben', () => {
  it('meldet beim Einstellen, wie viele Tickets jetzt wontfix sind, im Kopf des Boards', async () => {
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 2 })
    expect(await useWorkflowWritesStore().setSunset('alpha', 'zu teuer')).toEqual({ ok: true })
    expect(fakeApi().workflow.sunsetFeature).toHaveBeenCalledWith({ feature: 'alpha', reason: 'zu teuer' })
    expect(useWorkflowNoticesStore().boardNotice).toMatchObject({
      text: 'Das Feature ist eingestellt, 2 Tickets sind jetzt wontfix.'
    })
    expect(useWorkflowNoticesStore().boardNotice?.error).toBeFalsy()
  })

  it('nennt die Zahl einzeln und lässt sie bei null weg', async () => {
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 1 })
    await useWorkflowWritesStore().setSunset('alpha', 'x')
    expect(useWorkflowNoticesStore().boardNotice?.text).toBe('Das Feature ist eingestellt, 1 Ticket ist jetzt wontfix.')
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 0 })
    await useWorkflowWritesStore().setSunset('alpha', 'x')
    expect(useWorkflowNoticesStore().boardNotice?.text).toBe('Das Feature ist eingestellt.')
  })

  it('räumt den Hinweis des offenen Tickets ab, der nach dem Einstellen nicht mehr stimmt', async () => {
    useWorkflowNoticesStore().notify('Altes Ticket gespeichert')
    expect(useWorkflowNoticesStore().ticketNotice).toBeDefined()
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 0 })
    await useWorkflowWritesStore().setSunset('alpha', 'x')
    expect(useWorkflowNoticesStore().ticketNotice).toBeUndefined()
  })

  it('wiederbeleben ohne Tickets meldet nur das Feature, mit „restoreTickets“ auch deren Zahl', async () => {
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 3 })
    expect(await useWorkflowWritesStore().revive('alpha', { restoreTickets: false })).toEqual({ ok: true })
    expect(fakeApi().workflow.sunsetFeature).toHaveBeenLastCalledWith({ feature: 'alpha', reason: undefined })
    expect(useWorkflowNoticesStore().boardNotice?.text).toBe(
      'Das Feature ist wieder aktiv. Tickets mit wontfix bleiben, wie sie sind.'
    )

    expect(await useWorkflowWritesStore().revive('alpha', { restoreTickets: true })).toEqual({ ok: true })
    expect(fakeApi().workflow.sunsetFeature).toHaveBeenLastCalledWith({
      feature: 'alpha',
      reason: undefined,
      restoreTickets: true
    })
    expect(useWorkflowNoticesStore().boardNotice?.text).toContain('3')
  })

  it('beim Einstellen geht „restoreTickets“ nie mit', async () => {
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 0 })
    await useWorkflowWritesStore().setSunset('alpha', 'x', { restoreTickets: true })
    expect(fakeApi().workflow.sunsetFeature).toHaveBeenCalledWith({ feature: 'alpha', reason: 'x' })
  })

  it('übersetzt „refused“ und „failed“ in Meldungen für den Dialog, ohne den Board-Hinweis zu setzen', async () => {
    fakeApi().workflow.sunsetFeature.mockResolvedValue({ kind: 'refused', reason: 'gone' })
    expect(await useWorkflowWritesStore().setSunset('alpha', 'x')).toEqual({
      ok: false,
      message: 'Dieses Feature gibt es nicht mehr.'
    })

    fakeApi().workflow.sunsetFeature.mockResolvedValue({
      kind: 'failed',
      reason: 'denied',
      entry: 'alpha/spec.md',
      tickets: 1
    })
    expect(await useWorkflowWritesStore().setSunset('alpha', 'x')).toEqual({
      ok: false,
      message:
        'Einstellen ist gescheitert: alpha/spec.md: Dafür fehlen die Rechte. 1 Ticket ist schon wontfix; spec.md ist unverändert.'
    })
    expect(await useWorkflowWritesStore().revive('alpha', { restoreTickets: false })).toMatchObject({ ok: false })
    expect(useWorkflowNoticesStore().boardNotice).toBeUndefined()
  })

  it('fängt einen Fehler der Verbindung ab, meldet ihn und gibt eine Meldung zurück', async () => {
    fakeApi().workflow.sunsetFeature.mockRejectedValue(new Error('weg'))
    const result = await useWorkflowWritesStore().setSunset('alpha', 'x')
    expect(result.ok).toBe(false)
    expect(result.message).toContain('weg')
    expect(reported).toHaveBeenCalledWith('Feature einstellen', expect.any(Error))
    await useWorkflowWritesStore().revive('alpha', { restoreTickets: false })
    expect(reported).toHaveBeenLastCalledWith('Feature wiederbeleben', expect.any(Error))
  })
})

describe('storeConfigInRepo: Im Repository speichern', () => {
  it('„saved“ übernimmt den Stand und meldet, dass die Datei jetzt gilt', async () => {
    const repo = stateOf('repo')
    fakeApi().workflow.storeConfigInRepo.mockResolvedValue({ kind: 'saved', state: repo })
    expect(await workflow.storeConfigInRepo()).toEqual({
      ok: true,
      message: 'Die Konfiguration liegt jetzt in `.minimap/workflow.json`.'
    })
    expect(workflow.configSource).toBe('repo')
    expect(workflow.configHash).toBe('h1')
  })

  it('„exists“ übernimmt den Stand, ist aber kein Erfolg: Die vorhandene Datei bleibt', async () => {
    fakeApi().workflow.storeConfigInRepo.mockResolvedValue({ kind: 'exists', state: stateOf('repo') })
    const result = await workflow.storeConfigInRepo()
    expect(result.ok).toBe(false)
    expect(result.message).toContain('gibt es schon')
    expect(workflow.configSource).toBe('repo')
  })

  it('„refused“ und „failed“ lassen den Stand, wie er ist', async () => {
    fakeApi().workflow.storeConfigInRepo.mockResolvedValue({ kind: 'refused' })
    const refused = await workflow.storeConfigInRepo()
    expect(refused.ok).toBe(false)
    expect(workflow.configSource).not.toBe('repo')

    fakeApi().workflow.storeConfigInRepo.mockResolvedValue({ kind: 'failed', reason: 'denied', entry: '.minimap' })
    expect(await workflow.storeConfigInRepo()).toEqual({
      ok: false,
      message: 'Speichern gescheitert: .minimap: Dafür fehlen die Rechte.'
    })
    expect(workflow.configSource).not.toBe('repo')
  })

  it('ein Fehler der Verbindung wird zur Meldung', async () => {
    fakeApi().workflow.storeConfigInRepo.mockRejectedValue(new Error('weg'))
    expect(await workflow.storeConfigInRepo()).toEqual({ ok: false, message: expect.stringContaining('weg') })
  })
})
