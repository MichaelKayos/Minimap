import { describe, expect, it, vi } from 'vitest'
import { accountPreferences, accountSessions } from '@src/main/app/account-sessions'
import { jsonAccountBindings } from '@src/main/adapters/app-data/account-bindings'
import type { AgentSessions } from '@src/main/ports/agent-provider'
import type { AttachId } from '@src/shared/sessions/provider-io'
import { instanceId } from '@src/shared/sessions/provider-target'
import type { SessionId } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { parse } from 'valibot'

const work = parse(instanceId, 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11')
const cwd = '/repo'
const session = '0c0ffee0-0000-4000-8000-000000000001' as SessionId
const foreign = 'feedface-0000-4000-8000-000000000004' as SessionId
const attachId = '0c0ffee0' as AttachId
const input = { folder: '', name: '', prompt: '' }

/** Die Sessions eines Kontos, die jeden Aufruf mit ihrem Namen aufschreiben. */
function sessionsOf(name: string, calls: string[], agents: unknown[] = []) {
  const done = (what: string, value: unknown) => {
    calls.push(`${name}.${what}`)
    return { ok: true, value }
  }
  return {
    listAgents: async () => done('list', agents),
    startInBackground: async () => done('start', { attachId, output: '' }),
    resumeInBackground: async () => done('resume', { attachId, output: '', copy: false }),
    attach: () => done('attach', {}),
    checkStart: async () => void done('check', {}),
    stop: async () => done('stop', {}),
    remove: async () => done('remove', {}),
    backgroundTurns: {
      resumable: async () => done('turn-resumable', true),
      stop: async () => done('turn-stop', true),
      resume: async () => done('turn-resume', { attachId, copy: false })
    },
    metadata: { startedSessionId: async () => void done('started', {}), liveJobAttachId: async () => attachId }
  } as unknown as AgentSessions
}

function setup() {
  const calls: string[] = []
  const { appData } = memoryAppData()
  const accounts = new Map([[work as string, sessionsOf('arbeit', calls, [{ sessionId: session, attachId }])]])
  const open = (first = sessionsOf('erstes', calls)) =>
    accountSessions(
      first,
      {
        ids: () => [...accounts.keys()],
        agentOf: (id) => (accounts.has(id) ? { sessions: accounts.get(id)! } : undefined),
        folderOf: (id) => (accounts.has(id) ? `/konten/${id}` : undefined),
        onChanged: () => ({ dispose: () => {} })
      },
      jsonAccountBindings(appData)
    )
  return { calls, accounts, open }
}

/** Alles, was eine bekannte Session anfasst. */
async function touch(sessions: AgentSessions) {
  return [
    await sessions.resumeInBackground(session, cwd),
    await sessions.stop(attachId),
    await sessions.remove(attachId)
  ]
}

describe('Sessions je Konto (mehrere-konten/04)', () => {
  it('startet ohne Angabe im ersten Konto und fragt dann kein anderes', async () => {
    const { calls, open } = setup()
    const sessions = open()
    await sessions.startInBackground(input, cwd)
    await touch(sessions)
    expect(calls.every((call) => call.startsWith('erstes.'))).toBe(true)
  })

  it('bindet eine Session an ihr Konto, auch nach einem Neustart', async () => {
    const { calls, open } = setup()
    await open().startInBackground({ ...input, account: work }, cwd)
    const again = open()
    expect((await touch(again)).every((result) => result.ok)).toBe(true)
    // Das Anhängen bereitet die Route im Ordner des Kontos vor.
    expect(again.attachPlace?.(attachId)).toEqual({ account: work, attachId })
    await again.checkStart?.({ path: 'claude.terminal', cwd }, session)
    await again.backgroundTurns?.resumable(session, attachId, cwd)
    await again.backgroundTurns?.stop(attachId, cwd)
    await again.metadata.startedSessionId(attachId, cwd, 0)
    expect(calls).toEqual(
      ['start', 'resume', 'stop', 'remove', 'check', 'turn-resumable', 'turn-stop', 'started'].map(
        (call) => `arbeit.${call}`
      )
    )
  })

  it('setzt einen Hintergrund-Turn im Konto seiner Session fort, ohne ihr Konto gar nicht', async () => {
    const { calls, accounts, open } = setup()
    const sessions = open()
    await sessions.startInBackground({ ...input, account: work }, cwd)
    calls.length = 0
    const resume = () => sessions.backgroundTurns?.resume(session, attachId, cwd, 'Weiter', async () => true)
    expect(await resume()).toEqual({ value: { attachId, copy: false } })
    accounts.clear()
    expect(await resume()).toEqual({ reason: 'unavailable' })
    expect(calls).toEqual(['arbeit.turn-resume'])
  })

  it('merkt das Konto einer Session aus dem Start-Terminal und nennt sie in der Liste', async () => {
    const { calls, open } = setup()
    const sessions = open()
    sessions.noteStarted?.(attachId, work)
    expect(await sessions.listAgents()).toMatchObject({ ok: true, value: [{ sessionId: session }] })
    await sessions.stop(attachId)
    expect(calls).toEqual(['erstes.list', 'arbeit.list', 'arbeit.stop'])
  })

  it('nennt das Konto einer gelisteten Session, bei einer fremden keins (mehrere-konten/09)', async () => {
    const { calls, open } = setup()
    const sessions = open(sessionsOf('erstes', calls, [{ sessionId: foreign }]))
    sessions.noteStarted?.(attachId, work)
    expect(sessions.accountOf?.(foreign)).toBeUndefined()
    await sessions.listAgents()
    expect(sessions.accountOf?.(session)).toBe(work)
    expect(sessions.accountOf?.(foreign)).toBe('claude')
    expect(sessions.accountOf?.('feedface-0000-4000-8000-000000000003' as SessionId)).toBeUndefined()
  })

  it('behält die Session nach /clear unter ihrer neuen ID beim Konto', async () => {
    const { calls, accounts, open } = setup()
    const cleared = 'feedface-0000-4000-8000-000000000002' as SessionId
    const sessions = open()
    await sessions.startInBackground({ ...input, account: work }, cwd)
    accounts.set(work, sessionsOf('arbeit', calls, [{ sessionId: cleared, attachId }]))
    await sessions.listAgents()
    calls.length = 0
    await open().resumeInBackground(cleared, cwd)
    expect(calls).toEqual(['arbeit.resume'])
  })

  it('nimmt für ein entferntes Konto nie das erste, sondern lehnt ab', async () => {
    const { calls, accounts, open } = setup()
    const sessions = open()
    await sessions.startInBackground({ ...input, account: work }, cwd)
    accounts.clear()
    calls.length = 0
    const refused = { ok: false, failure: expect.objectContaining({ kind: 'account-missing' }) }
    expect(await touch(sessions)).toEqual([refused, refused, refused])
    // Das Anhängen lehnt der Startdienst des genannten Kontos ab (`terminal-attach-call.test.ts`).
    expect(sessions.attachPlace?.(attachId)).toMatchObject({ account: work })
    expect(await sessions.startInBackground({ ...input, account: work }, cwd)).toEqual(refused)
    expect(await sessions.checkStart?.({ path: 'claude.terminal', cwd }, session)).toMatchObject({
      kind: 'account-missing'
    })
    expect(calls).toEqual([])
  })

  it('liest die Einstellungen für einen Start aus dem Ordner seines Kontos', async () => {
    const preferences = (accepted: boolean) => ({
      settingsVariables: [],
      bypassDisclaimerAccepted: () => accepted,
      claudeDefaults: vi.fn(async () => ({ model: accepted ? 'opus' : 'haiku' })),
      autoModeHidden: async () => accepted
    })
    const all = accountPreferences(preferences(false), (id) =>
      id === work ? { sessions: {} as never, preferences: preferences(true) } : undefined
    )
    expect(all.bypassDisclaimerAccepted()).toBe(false)
    expect(all.bypassDisclaimerAccepted(work)).toBe(true)
    expect(all.bypassDisclaimerAccepted('claude:weg')).toBe(false)
    expect(await all.claudeDefaults(cwd, {}, undefined, work)).toEqual({ model: 'opus' })
    expect(await all.autoModeHidden(cwd, {}, work)).toBe(true)
    expect(await all.autoModeHidden(cwd, {})).toBe(false)
  })
})
