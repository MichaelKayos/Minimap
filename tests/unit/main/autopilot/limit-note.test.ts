import { describe, expect, it, vi } from 'vitest'
import { noteLimit } from '@src/main/autopilot/limit-note'
import { memoryFiles } from '@tests/fakes/memory-files'

const path = '.scratch/f/issues/01-t.md'

describe('Zeile im Ticket nach einem Grenzstopp (laufgrenzen/05)', () => {
  it('steht unter „Comments“ der Kopie im Worktree', async () => {
    const files = memoryFiles({ [path]: '# 01: T\n\n**Status:** ready-for-agent\n\n## Comments\n\n- alt\n' })
    const update = vi.spyOn(files, 'update')
    expect(await noteLimit(files, '/wt/f-01', path, 120)).toEqual({})
    expect(update.mock.calls[0]![0]).toBe('/wt/f-01')
    expect(new TextDecoder().decode(files.contents().get(path))).toBe(
      '# 01: T\n\n**Status:** ready-for-agent\n\n## Comments\n\n- alt\n- **An Grenze gestoppt:** Zeit, 120 Minuten\n'
    )
  })

  it('legt kein Ticket an, wenn die Kopie fehlt oder der Pfad hinausführt', async () => {
    const files = memoryFiles({})
    expect(await noteLimit(files, '/wt/f-01', path, 120)).toEqual({ reason: 'missing' })
    expect(await noteLimit(files, '/wt/f-01', '../01-t.md', 120)).toEqual({ reason: 'outside' })
    expect(files.contents().size).toBe(0)
  })
})
