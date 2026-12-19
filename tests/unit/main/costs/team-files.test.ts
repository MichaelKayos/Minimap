/**
 * Die Dateien der Momentaufnahmen (kosten/09): Fehlt `.minimap/usage/`, legt das Speichern den Ordner an; ein
 * Grund des Ports kommt als geschlossene Menge zurück; scheitert der Rechnername, gilt der Ersatzname.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createTeamFiles, type TeamFileParts } from '@src/main/costs/team-files'
import { emptyCostData } from '@tests/fakes/cost-data'

const ROOT = '/repo' as AbsolutePath

function parts(fields: Partial<TeamFileParts['files']> = {}, machineName = () => 'Rechner') {
  const files: TeamFileParts['files'] = {
    list: vi.fn(async () => ({ reason: 'missing' as const })),
    readText: vi.fn(async () => ({ reason: 'missing' as const })),
    update: vi.fn(async () => ({ text: '', version: 'v', written: true })),
    makeFolder: vi.fn(async () => 'created' as const),
    ...fields
  }
  const log = { error: vi.fn() }
  return { files, log, team: createTeamFiles({ files, machineName, log, now: () => new Date(0) }) }
}

describe('Momentaufnahme speichern (kosten/09)', () => {
  it('legt den fehlenden Ordner an und schreibt dann', async () => {
    let calls = 0
    const update = vi.fn(async () =>
      ++calls === 1 ? { reason: 'missing' as const } : { text: '', version: 'v', written: true }
    )
    const { files, team } = parts({ update })
    expect(await team.save(ROOT, emptyCostData())).toEqual({ kind: 'saved', file: '.minimap/usage/rechner.json' })
    expect(files.makeFolder).toHaveBeenCalledWith(ROOT, '.minimap/usage', { parents: true })
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('gibt Gründe des Ports weiter, die die Oberfläche nennt, sonst `io`', async () => {
    const denied = parts({ update: vi.fn(async () => ({ reason: 'denied' as const })) })
    expect(await denied.team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'denied' })
    const changed = parts({ update: vi.fn(async () => ({ reason: 'changed' as const })) })
    expect(await changed.team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'io' })
    const noFolder = parts({
      update: vi.fn(async () => ({ reason: 'missing' as const })),
      makeFolder: vi.fn(async () => ({ reason: 'no-space' as const }))
    })
    expect(await noFolder.team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'no-space' })
  })

  it('nimmt ohne Rechnername den Ersatznamen und protokolliert', async () => {
    const { team, log } = parts({}, () => {
      throw new Error('kein Name')
    })
    expect(await team.save(ROOT, emptyCostData())).toEqual({ kind: 'saved', file: '.minimap/usage/machine.json' })
    expect(log.error).toHaveBeenCalledTimes(1)
  })

  it('liest ohne Ordner keine Momentaufnahmen', async () => {
    expect(await parts().team.others(ROOT)).toEqual([])
  })
})
