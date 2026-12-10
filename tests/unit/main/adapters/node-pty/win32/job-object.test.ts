import { describe, expect, it, vi } from 'vitest'
import { loadProcessJobs } from '../../../../../../src/main/adapters/node-pty/win32/job-object'

/** Das Addon, wie `native/job-object/` es baut: Nummern für Jobs, Fehlercodes von Windows. */
function fakeAddon() {
  return {
    contain: vi.fn((pid: number) => (pid === 0 ? { error: 87 } : { job: 7 })),
    terminate: vi.fn(() => true),
    release: vi.fn(() => true),
    processes: vi.fn((job: number): unknown =>
      job === 7
        ? [
            { pid: 10, ppid: 4711, name: 'C:\\Programme\\nodejs\\node.exe' },
            { pid: 11, name: 'cmd.exe' },
            { pid: 'zwölf', name: 'kaputt' }
          ]
        : undefined
    )
  }
}

describe('Addon des Job-Objekts laden (terminal/25)', () => {
  it('ohne Pfad, wenn es nicht lädt oder eine fremde Form hat: ein Grund statt eines Wurfs', () => {
    expect(loadProcessJobs(undefined, () => fakeAddon())).toMatchObject({ reason: 'no-path' })
    const unloadable = loadProcessJobs('C:/fehlt.node', () => {
      throw new Error('nicht gefunden')
    })
    expect(unloadable).toEqual({ reason: 'unloadable', detail: 'C:/fehlt.node: Error: nicht gefunden' })
    expect(loadProcessJobs('x.node', () => ({ contain: () => ({}) }))).toEqual({
      reason: 'unexpected-shape',
      detail: 'x.node'
    })
  })

  it('reicht Aufnahme, hartes Ende und Freigabe mit der Nummer des Jobs durch', () => {
    const addon = fakeAddon()
    const loaded = loadProcessJobs('job_object.node', () => addon)
    if (!('jobs' in loaded)) throw new Error('nicht geladen')
    const contained = loaded.jobs.contain(4711)
    if (!('job' in contained)) throw new Error('nicht aufgenommen')
    contained.job.terminate()
    contained.job.release()
    expect(addon.contain).toHaveBeenCalledWith(4711)
    expect(addon.terminate).toHaveBeenCalledWith(7)
    expect(addon.release).toHaveBeenCalledWith(7)
  })

  it('ein Fehler des Addons kommt als Code; eine fremde Antwort als -1', () => {
    const addon = fakeAddon()
    const loaded = loadProcessJobs('job_object.node', () => addon)
    if (!('jobs' in loaded)) throw new Error('nicht geladen')
    expect(loaded.jobs.contain(0)).toEqual({ error: 87 })
    addon.contain.mockReturnValueOnce({ job: 'sieben' } as never)
    expect(loaded.jobs.contain(1)).toEqual({ error: -1 })
  })

  it('listet die Prozesse im Job; Einträge, die nicht passen, fallen weg; keine Liste heißt undefined', () => {
    const addon = fakeAddon()
    const loaded = loadProcessJobs('job_object.node', () => addon)
    if (!('jobs' in loaded)) throw new Error('nicht geladen')
    const contained = loaded.jobs.contain(4711)
    if (!('job' in contained)) throw new Error('nicht aufgenommen')
    expect(contained.job.processes()).toEqual([
      { pid: 10, ppid: 4711, name: 'C:\\Programme\\nodejs\\node.exe' },
      { pid: 11, name: 'cmd.exe' }
    ])
    expect(addon.processes).toHaveBeenCalledWith(7)
    addon.processes.mockReturnValueOnce(undefined)
    expect(contained.job.processes()).toBeUndefined()
  })
})
