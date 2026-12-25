import { jsonCosts } from '@src/main/adapters/app-data/cost-profile'
/**
 * Bezeichnung und Kennung des Rechners (kosten/09): vorgegeben der Hostname, die Kennung einmal zufällig und dann
 * fest, ein ungültiges Feld fällt auf die Vorgabe zurück, eine nicht lesbare Datei wird nicht überschrieben.
 */
import { describe, expect, it, vi } from 'vitest'
import { createMachineLabels } from '@src/main/costs/machine-label'
import { APP_FILES } from '@src/main/ports/app-data'
import { failingAppData, fakeAppData, memoryAppData } from '@tests/fakes/app-data'

function labels(appData = memoryAppData().appData, hostname = () => 'Luis-MacBook.local') {
  let count = 0
  const log = { error: vi.fn() }
  return {
    log,
    labels: createMachineLabels({
      machineStore: jsonCosts(appData, 'posix'),
      hostname,
      newId: () => `id-${++count}`,
      log
    })
  }
}

describe('Bezeichnung des Rechners (kosten/09)', () => {
  it('nimmt beim ersten Mal den Hostname und eine neue Kennung und merkt sich beide', () => {
    const { appData, files } = memoryAppData()
    expect(labels(appData).labels.current()).toEqual({ label: 'Luis-MacBook', machineId: 'id-1' })
    expect(files.get(APP_FILES.machineLabel)).toEqual({ label: 'Luis-MacBook', machineId: 'id-1' })
    // Ein neuer Start mit anderem Hostname behält beides.
    expect(labels(appData, () => 'anders').labels.current()).toEqual({ label: 'Luis-MacBook', machineId: 'id-1' })
  })

  it('ändert nur die Bezeichnung, aufgeräumt; eine leere lehnt es ab', () => {
    const { appData, files } = memoryAppData()
    const { labels: one } = labels(appData)
    expect(one.rename('  Büro  ')).toEqual({ kind: 'saved', label: 'Büro' })
    expect(one.current()).toEqual({ label: 'Büro', machineId: 'id-1' })
    expect(files.get(APP_FILES.machineLabel)).toEqual({ label: 'Büro', machineId: 'id-1' })
    expect(one.rename('   ')).toEqual({ kind: 'failed', reason: 'invalid' })
  })

  it('setzt ein ungültiges Feld auf die Vorgabe zurück und behält das gültige', () => {
    const { appData, files } = memoryAppData({ [APP_FILES.machineLabel]: { label: '', machineId: 'fest' } })
    expect(labels(appData).labels.current()).toEqual({ label: 'Luis-MacBook', machineId: 'fest' })
    expect(files.get(APP_FILES.machineLabel)).toEqual({ label: 'Luis-MacBook', machineId: 'fest' })
  })

  it('schreibt eine nicht lesbare oder neuere Datei nicht und meldet ein gescheitertes Speichern', () => {
    const update = vi.fn(() => ({ ok: true }) as const)
    const unreadable = fakeAppData({ read: () => ({ ok: false, reason: 'io' }), update })
    expect(labels(unreadable).labels.current()).toEqual({ label: 'Luis-MacBook', machineId: 'id-1' })
    expect(update).not.toHaveBeenCalled()
    const { labels: broken, log } = labels(failingAppData({ write: 'io' }))
    expect(broken.rename('Neu')).toEqual({ kind: 'failed', reason: 'io' })
    expect(log.error).toHaveBeenCalled()
  })

  it('nennt als Identität nur eine gespeicherte Kennung, mit dem jüngsten Namen (workflows/85)', () => {
    const { labels: one } = labels()
    expect(one.identity()).toEqual({ label: 'Luis-MacBook', machineId: 'id-1' })
    one.rename('Büro')
    expect(one.identity()).toEqual({ label: 'Büro', machineId: 'id-1' })
    const { labels: unsaved } = labels(failingAppData({ write: 'io' }))
    expect(unsaved.identity()).toBeUndefined()
    expect(unsaved.current().machineId).toBe('id-1')
  })

  it('nimmt ohne Hostname den Ersatznamen und protokolliert', () => {
    const { labels: one, log } = labels(undefined, () => {
      throw new Error('kein Name')
    })
    expect(one.current().label).toBe('machine')
    expect(log.error).toHaveBeenCalledTimes(1)
  })
})
