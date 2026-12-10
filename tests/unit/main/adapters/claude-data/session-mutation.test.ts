import { describe, expect, it, vi } from 'vitest'
import { inProjectDirOrAnywhere } from '@src/main/adapters/claude-data/session-mutation'
import { sid } from '@tests/fakes/session-id'

const id = sid('aaaaaaaa-0000-4000-8000-000000000001')
const dir = '/Users/alice/code/demo'
const notFound = (): Error => new Error(`Session ${id} not found in project directory for ${dir}`)

describe('Umbenennen und Archivieren: Projektordner zu `dir`, sonst alle', () => {
  it('ruft das SDK genau einmal mit `dir`, wenn das gelingt', async () => {
    const call = vi.fn(async () => {})
    await inProjectDirOrAnywhere(id, dir, call)
    expect(call.mock.calls).toEqual([[{ dir }]])
  })

  it('fragt genau einmal ohne `dir`, wenn die Session im Projektordner fehlt', async () => {
    const call = vi.fn(async (options: { dir?: string }) => {
      if (options.dir) throw notFound()
    })
    await inProjectDirOrAnywhere(id, dir, call)
    expect(call.mock.calls).toEqual([[{ dir }], [{}]])
  })

  it('gibt den Fehler des zweiten Aufrufs weiter, ohne ein drittes Mal zu fragen', async () => {
    const elsewhere = new Error(`Session ${id} not found in any project directory`)
    const call = vi.fn(async (options: { dir?: string }) => {
      throw options.dir ? notFound() : elsewhere
    })
    await expect(inProjectDirOrAnywhere(id, dir, call)).rejects.toBe(elsewhere)
    expect(call).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['ein anderer Fehler', new Error('EACCES: permission denied')],
    [
      '„nicht gefunden“ für eine andere Session',
      new Error(`Session bbbbbbbb-0000-4000-8000-000000000002 not found in project directory for ${dir}`)
    ],
    [
      '„nicht gefunden“ für einen anderen Ordner',
      new Error(`Session ${id} not found in project directory for /anderswo`)
    ],
    ['kein Error', `Session ${id} not found in project directory for ${dir}`]
  ])('gibt %s unverändert weiter', async (_, error) => {
    const call = vi.fn(async () => {
      throw error
    })
    await expect(inProjectDirOrAnywhere(id, dir, call)).rejects.toBe(error)
    expect(call).toHaveBeenCalledTimes(1)
  })
})
