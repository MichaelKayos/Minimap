/** Beenden und Wecken der Sessions angehaltener Läufe (workflows/84), über das echte `stop` und das echte Fortsetzen. */
import { tmpdir } from 'node:os'
import { describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { workflowSessionHalt } from '@src/main/app/workflow-session-halt'
import type { Whereabouts } from '@src/main/sessions/activity'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import type { Failure } from '@src/shared/failure'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

const root = absolutePath('/projekt')
const folder = absolutePath(tmpdir())
const id = sid('s1')
const attachId = checkedAttachId('kurz')
const text = catalogueTexts('de')

type Parts = Parameters<typeof workflowSessionHalt>[0]
function setup() {
  const world = {
    listed: { status: 'running', location: 'background', attachId } as ListedNow | undefined,
    place: { running: false, stoppedAttachId: attachId } as Whereabouts,
    typing: false,
    direct: false,
    native: false,
    movedTo: undefined as SessionId | undefined,
    leased: true,
    occupied: false,
    permitted: true,
    wanted: true
  }
  const cli = {
    stop: vi.fn(async (_id: typeof attachId, beforeRun?: () => undefined) => {
      beforeRun?.()
      return { stdout: '', stderr: '', exitCode: 0 }
    }),
    remove: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })),
    resumeInBackground: vi.fn(async (): Promise<unknown> => ({
      ok: true,
      value: { attachId, output: '', copy: false }
    }))
  }
  const closeTerminal = vi.fn(async () => undefined)
  const release = vi.fn()
  const holdStarting = vi.fn()
  const claimWriter = vi.fn(async () => (world.occupied ? { reason: 'busy' } : { value: { dispose: release } }))
  const parts = {
    stop: {
      platform: { id: 'linux' },
      cli,
      listedNow: async () => world.listed,
      listedAfresh: async (asked: SessionId) => (asked === (world.movedTo ?? id) ? world.listed : undefined),
      continuationOf: async (asked: SessionId) => (asked === id ? world.movedTo : undefined),
      pushNow: async () => {},
      forgetLocation: () => {},
      schedulePush: () => {},
      terminals: {
        stopSession: (_: SessionId, run: () => unknown) => run(),
        closeTerminal,
        hasTerminalWork: () => true,
        stopsSucceeded: () => 0
      }
    },
    resume: {
      service: { commands: { permits: () => world.permitted }, read: { get: () => undefined } },
      cli,
      files: environmentFiles,
      whereabouts: async () => world.place,
      cwdInEnvironment: async () => folder,
      reserveWorktreeShell: async () => ({ dispose: () => {} }),
      inRemovedWorktree: () => false,
      sessionIdOf: vi.fn(async () => id),
      continuationOf: async () => undefined,
      worktreeOf: async () => undefined,
      holdStarting,
      terminals: {
        withBackgroundLease: async (_: SessionId, work: () => unknown) => (world.leased ? work() : undefined)
      }
    },
    terminals: { isTyping: () => world.typing, isDirectTerminal: () => world.direct },
    sessionsOf: async () => [session({ id, ...(world.native && { kind: 'native' }) })],
    claimWriter,
    text
  }
  const halt = workflowSessionHalt(parts as unknown as Parts)
  const begin = vi.fn(() => world.wanted)
  const wake = () => halt.wake({ environment: root as AbsolutePath, runId: 'lauf', sessionId: id, begin })
  return {
    world,
    cli,
    closeTerminal,
    claimWriter,
    release,
    holdStarting,
    halt,
    wake,
    begin,
    sessionIdOf: parts.resume.sessionIdOf
  }
}

describe('Ansehen', () => {
  it.each([
    [{}, 'running'],
    [{ listed: undefined }, 'ended'],
    [{ listed: { status: 'running', location: 'terminal' } }, 'taken-over'],
    [{ typing: true }, 'taken-over'],
    [{ direct: true }, 'taken-over'],
    [{ movedTo: sid('neu') }, 'taken-over'],
    [{ native: true }, 'unsupported'],
    [{ listed: { status: 'running' } }, undefined]
  ])('%j ist %s', async (changes, expected) => {
    const context = setup()
    Object.assign(context.world, changes)
    expect(await context.halt.look(root, id)).toBe(expected)
  })
})

describe('Beenden', () => {
  it('trennt das eigene Terminal und beendet die Session mit der kurzen ID', async () => {
    const context = setup()
    expect(await context.halt.end(id)).toBe('ended')
    expect(context.closeTerminal).toHaveBeenCalledBefore(context.cli.stop)
    expect(context.cli.stop).toHaveBeenCalledExactlyOnceWith(attachId, expect.any(Function))
  })
  it('startet den Stopp nach Entzug der Erlaubnis während der Vorbereitung nicht mehr', async () => {
    const context = setup()
    const started = vi.fn()
    context.cli.stop.mockImplementationOnce(async (_id, beforeRun) => {
      context.world.permitted = false
      beforeRun?.()
      started()
      return { stdout: '', stderr: '', exitCode: 0 }
    })
    expect(await context.halt.end(id)).toBe('failed')
    expect(context.cli.stop).toHaveBeenCalledExactlyOnceWith(attachId, expect.any(Function))
    expect(started).not.toHaveBeenCalled()
  })
  it('lässt eine Session, in die der Nutzer gerade tippt, auch im letzten Moment', async () => {
    const context = setup()
    let asked = 0
    Object.defineProperty(context.world, 'typing', { get: () => ++asked > 2 })
    expect(await context.halt.end(id)).toBe('taken-over')
    expect(context.closeTerminal).not.toHaveBeenCalled()
    expect(context.cli.stop).not.toHaveBeenCalled()
  })
  it.each([
    [
      'ohne Antwort',
      (context: ReturnType<typeof setup>) =>
        Object.defineProperty(context.world, 'listed', {
          get: () => {
            throw new Error('Liste nicht lesbar')
          }
        })
    ],
    [
      'ohne den Ort der Session',
      (context: ReturnType<typeof setup>) => Object.assign(context.world, { listed: { status: 'running' } })
    ]
  ])('ist ungewiss, wenn die Abfrage %s bleibt, und beendet nichts', async (_, change) => {
    const context = setup()
    change(context)
    expect(await context.halt.end(id)).toBe('unknown')
    expect(context.closeTerminal).not.toHaveBeenCalled()
    expect(context.cli.stop).not.toHaveBeenCalled()
  })
  it('meldet ein gescheitertes `claude stop`', async () => {
    const context = setup()
    context.cli.stop.mockResolvedValueOnce({ stdout: '', stderr: 'nein', exitCode: 1 })
    expect(await context.halt.end(id)).toBe('failed')
  })
})

describe('Wecken', () => {
  it('startet dieselbe Session mit dem Auftrag, zuerst den Worktree zu prüfen, und hält den Ordner für sie', async () => {
    const context = setup()
    expect(await context.wake()).toBe('woken')
    expect(context.cli.resumeInBackground).toHaveBeenCalledWith(id, folder, undefined, text('workflow.resume'))
    expect(context.claimWriter).toHaveBeenCalledWith(root, folder, { kind: 'workflow', label: 'lauf', reuse: id })
  })
  it.each([
    ['läuft schon im Hintergrund', { place: { running: true, location: 'background' } }, 'session-in-use'],
    ['läuft im Terminal', { place: { running: true, location: 'terminal' } }, 'session-in-use'],
    // Ohne gestoppten Eintrag nähme die CLI die Rechte der Einstellungen statt der gespeicherten.
    ['ist nicht als gestoppt bekannt', { place: { running: false } }, 'resume-failed'],
    ['ist nicht mehr gewollt', { wanted: false }, 'resume-failed'],
    ['ist in der App offen', { leased: false }, 'later'],
    ['hat einen belegten Ordner', { occupied: true }, 'later']
  ])('startet nichts: Sie %s', async (_, changes, expected) => {
    const context = setup()
    Object.assign(context.world, changes)
    expect(await context.wake()).toBe(expected)
    expect(context.cli.resumeInBackground).not.toHaveBeenCalled()
    // Erst wenn alles andere geprüft ist, steht das Wecken im Journal.
    if (expected === 'later') expect(context.begin).not.toHaveBeenCalled()
  })
  it.each([
    ['unclear-start', 'resume-uncertain'],
    ['unexpected', 'resume-uncertain'],
    ['cli-failed', 'resume-failed'],
    ['signed-out', 'signed-out'],
    ['flag-locked', 'flag-locked'],
    ['workspace-trust', 'workspace-trust']
  ] as const)('%s wird %s', async (kind, expected) => {
    const context = setup()
    const failure: Failure = { kind, message: '' }
    context.cli.resumeInBackground.mockResolvedValueOnce({ ok: false, failure })
    expect(await context.wake()).toBe(expected)
  })
  it('hält einen gestarteten, aber nicht zugeordneten Prozess für ungewiss', async () => {
    const context = setup()
    context.sessionIdOf.mockRejectedValueOnce(new Error('Liste nicht lesbar'))
    expect(await context.wake()).toBe('resume-uncertain')
    expect(context.cli.resumeInBackground).toHaveBeenCalledTimes(1)
  })
  it('räumt eine Kopie weg, statt sie arbeiten zu lassen', async () => {
    const context = setup()
    context.cli.resumeInBackground.mockResolvedValueOnce({ ok: true, value: { attachId, output: '', copy: true } })
    expect(await context.wake()).toBe('resume-failed')
    expect(context.cli.stop).toHaveBeenCalledWith(attachId)
  })
  it('hält eine Kopie, die sich nicht wegräumen lässt, für ungewiss', async () => {
    const context = setup()
    context.cli.resumeInBackground.mockResolvedValueOnce({ ok: true, value: { attachId, output: '', copy: true } })
    context.cli.stop.mockRejectedValueOnce(new Error('weg'))
    expect(await context.wake()).toBe('resume-uncertain')
  })
  it('scheitert etwas nach dem Start, ist er ungewiss; davor ist ein neuer Versuch sicher', async () => {
    const after = setup()
    after.holdStarting.mockImplementationOnce(() => {
      throw new Error('danach')
    })
    expect(await after.wake()).toBe('resume-uncertain')
    const before = setup()
    before.claimWriter.mockRejectedValueOnce(new Error('davor'))
    expect(await before.wake()).toBe('later')
    expect(before.cli.resumeInBackground).not.toHaveBeenCalled()
  })
})
