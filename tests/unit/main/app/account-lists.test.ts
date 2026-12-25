/** Die Sessions zweier Konten in einer Liste (mehrere-konten/03): gleiche IDs, Ausfall, Entfernen und erneutes Hinzufügen. */
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { usageFoldersOf } from '@src/main/app/account-watchers'
import { accountSessions } from '@src/main/app/account-sessions'
import { jsonAccountBindings } from '@src/main/adapters/app-data/account-bindings'
import type { LocatedSession, TranscriptChange } from '@src/main/ports/agent-session-data'
import type { AgentSessions } from '@src/main/ports/agent-provider'
import { createSessionOwnership } from '@src/main/providers'
import type { AttachId, ListedAgent } from '@src/shared/sessions/provider-io'
import { FOLDER_ANSWER_MS } from '@src/shared/accounts/folder-answer'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeTranscriptIndex } from '@tests/fakes/claude-data'
import { sid } from '@tests/fakes/session-id'

const FIRST = '/konten/erstes'
const WORK = { id: 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11', folder: '/konten/arbeit' }
/** Derselbe Ordner, nach dem Entfernen neu eingetragen. */
const AGAIN = { id: 'claude:11111111-6a3c-4f43-9d0b-0f6f8f5a1c11', folder: '/konten/arbeit' }
const THIRD = { id: 'claude:22222222-6a3c-4f43-9d0b-0f6f8f5a1c11', folder: '/konten/drittes' }
const both = sid('0c0ffee0-0000-4000-8000-000000000001')
const attachId = '0c0ffee0' as AttachId
const onlyWork = sid('feedface-0000-4000-8000-000000000002')
const cwd = absolutePath('/repo')

type Row = [id: SessionId, lastModified: number]
/** Ein Ordner mit seinen Sessions; `broken`: Weder das SDK noch die CLI antwortet. */
function folder(name: string, calls: string[], rows: Row[]) {
  const state = { rows, broken: false, agents: [] as ListedAgent[] }
  let transcriptChanged: (change?: TranscriptChange) => void = () => {}
  let jobsChanged = () => {}
  const index = {
    ...fakeTranscriptIndex(),
    summaryOf: async (id: SessionId) => ({ lastMessage: `${name} ${id}`, continuedIn: both }),
    modifiedAt: () => name.length,
    subagentsOf: async (ids: SessionId[]) => [{ id: ids.join() }] as never,
    launchedFrom: async (ids: SessionId[]) => ids[0],
    clearedFrom: async (id: SessionId) => id,
    startedSessionsOf: async () => [{ attachId }] as never,
    neighboursOf: (ids: SessionId[]) => ids,
    jobOf: async () => attachId as string,
    historyOf: async (id: SessionId) => ({ value: [{ text: `${name} ${id}` }] }) as never,
    canReadSingle: async () => true
  }
  const located = ([sessionId, lastModified]: Row) =>
    ({ sessionId, lastModified, cwd, summary: name }) as unknown as LocatedSession
  const act = (what: string) => async (id: string) => {
    calls.push(`${name}.${what} ${id}`)
    return { ok: true, value: { attachId, output: '' } }
  }
  const failed = { ok: false, failure: { kind: 'cli-failed', message: name } } as const
  const sessions = {
    listSessions: async () => {
      if (state.broken) throw new Error('nicht lesbar')
      return { ok: true, value: state.rows.map(located) }
    },
    listAgents: async () => (state.broken ? failed : { ok: true, value: state.agents }),
    resumeInBackground: act('resume'),
    stop: act('stop'),
    remove: act('remove'),
    attach: (id: string) => ({ ok: true, value: { args: [name, id] } }),
    metadata: {
      getSessionInfo: async (id: SessionId) => {
        if (state.broken) throw new Error('nicht lesbar')
        const row = state.rows.find(([own]) => own === id)
        return row && located(row)
      },
      renameSession: act('rename'),
      archiveSession: act('archive'),
      readHostApp: async (_pid: number, id: SessionId) => `${name} ${id}`,
      watchTranscripts: async (changed: typeof transcriptChanged) => {
        transcriptChanged = changed
        return index
      },
      watchJobs: async (changed: () => void) => {
        jobsChanged = changed
        return { close: () => void calls.push(`${name}.jobs-close`) }
      }
    }
  } as unknown as AgentSessions
  return {
    state,
    sessions,
    index,
    transcript: (change?: TranscriptChange) => transcriptChanged(change),
    job: () => jobsChanged()
  }
}

function setup() {
  const calls: string[] = []
  const { appData } = memoryAppData()
  const first = folder('erstes', calls, [[both, 5]])
  const work = folder('arbeit', calls, [
    [onlyWork, 9],
    [both, 3]
  ])
  let accounts = [WORK]
  const heard = new Set<() => void>()
  const further = {
    ids: () => accounts.map(({ id }) => id),
    // Der Baustein eines Kontos bleibt derselbe, solange es eingetragen ist.
    agentOf: (id: string) => (accounts.some((account) => account.id === id) ? work : undefined),
    folderOf: (id: string) => accounts.find((account) => account.id === id)?.folder,
    onChanged: (listener: () => void) => {
      heard.add(listener)
      return { dispose: () => void heard.delete(listener) }
    }
  }
  const bindings = jsonAccountBindings(appData)
  const open = () => accountSessions(first.sessions, further, jsonAccountBindings(appData), () => FIRST)
  function register(list: (typeof WORK)[]) {
    accounts = list
    for (const listener of heard) listener()
  }
  return { calls, first, work, further, open, register, heard, bindings }
}

async function listed(sessions: AgentSessions) {
  const all = await sessions.listSessions()
  if (!all.ok) throw new Error(all.failure.message)
  return all.value.map(({ sessionId, summary }) => ({ sessionId, summary }))
}
/** Der Name, unter dem die App die Session `both` des zweiten Kontos führt. */
async function secondOf(sessions: AgentSessions): Promise<SessionId> {
  const found = (await listed(sessions)).find(
    ({ sessionId, summary }) => summary === 'arbeit' && sessionId !== onlyWork
  )
  if (!found) throw new Error('fehlt')
  return found.sessionId
}

describe('Dieselbe Session-ID in zwei Ordnern (D5)', () => {
  it('ergibt zwei Einträge, die jüngste Session zuerst; der des ersten Kontos behält seine ID', async () => {
    const { open } = setup()
    const sessions = open()
    const second = await secondOf(sessions)
    expect(second).toMatch(/^[\da-f]{8}-0c0ffee0-0000-4000-8000-000000000001$/)
    expect(await listed(sessions)).toEqual([
      { sessionId: onlyWork, summary: 'arbeit' },
      { sessionId: both, summary: 'erstes' },
      { sessionId: second, summary: 'arbeit' }
    ])
    expect([both, second, onlyWork].map((id) => sessions.accountOf?.(id))).toEqual(['claude', WORK.id, WORK.id])
    expect(await sessions.metadata.getSessionInfo(second)).toMatchObject({ sessionId: second, summary: 'arbeit' })
    expect(await sessions.metadata.getSessionInfo(both)).toMatchObject({ sessionId: both, summary: 'erstes' })
  })

  it('benennt um, archiviert, setzt fort, hängt an und beendet im Ordner des Kontos, unter dessen ID', async () => {
    const { open, calls } = setup()
    const sessions = open()
    const second = await secondOf(sessions)
    const short = second.slice(0, 8) as AttachId
    for (const [id, attach] of [[both, attachId] as const, [second, short] as const]) {
      await sessions.metadata.renameSession(id, 'Neu', cwd)
      await sessions.metadata.archiveSession(id, cwd)
      expect(await sessions.resumeInBackground(id, cwd)).toMatchObject({ ok: true, value: { attachId: attach } })
      await sessions.stop(attach)
      await sessions.remove(attach)
    }
    const actions = [`rename ${both}`, `archive ${both}`, `resume ${both}`, `stop ${attachId}`, `remove ${attachId}`]
    expect(calls).toEqual(['erstes', 'arbeit'].flatMap((name) => actions.map((action) => `${name}.${action}`)))
    // Die Route bereitet das Anhängen im Ordner des Kontos vor, mit der ID, die dessen CLI kennt.
    expect(sessions.attachPlace?.(short)).toEqual({ account: WORK.id, attachId })
    expect(sessions.attachPlace?.(attachId)).toMatchObject({ attachId })
    expect(await sessions.metadata.readHostApp(1, second)).toBe(`arbeit ${both}`)
  })

  it('hält beide in der Schreibreservierung auseinander, im Terminal wie im Hintergrund', async () => {
    const { open, first, work } = setup()
    const sessions = open()
    const second = await secondOf(sessions)
    const agent = { sessionId: both, attachId, kind: 'background', pid: 1 } as ListedAgent
    first.state.agents = [agent]
    work.state.agents = [agent]
    const agents = await sessions.listAgents()
    expect(agents.ok && agents.value.map((item) => [item.sessionId, item.attachId])).toEqual([
      [both, attachId],
      [second, second.slice(0, 8)]
    ])
    const ownership = createSessionOwnership()
    expect(ownership.reserve(both)).toBeDefined()
    expect(ownership.reserve(second)).toBeDefined()
    expect(ownership.reserve(second)).toBeUndefined()
  })

  it('behält den Namen nach einem Neustart, auch wenn die Session zuerst im anderen Konto auffällt', async () => {
    const { open, first } = setup()
    const second = await secondOf(open())
    first.state.rows = []
    const again = open()
    expect(await secondOf(again)).toBe(second)
    expect(again.accountOf?.(second)).toBe(WORK.id)
  })
})

describe('Solange ein Konto nicht lesbar ist, steht keine geteilte ID fest', () => {
  it('gibt dem ersten Konto seine ID zurück, sobald es wieder antwortet', async () => {
    const { open, first } = setup()
    const sessions = open()
    first.state.broken = true
    expect(await listed(sessions)).toContainEqual({ sessionId: both, summary: 'arbeit' })
    first.state.broken = false
    const all = await listed(sessions)
    expect(all).toContainEqual({ sessionId: both, summary: 'erstes' })
    expect(sessions.accountOf?.(both)).toBe('claude')
    const second = await secondOf(sessions)
    expect(second).toMatch(/^[\da-f]{8}-0c0ffee0-/)
    // Fest ist es erst jetzt, und so bleibt es auch nach einem Neustart.
    expect(await secondOf(open())).toBe(second)
  })

  it('hält zwei gelesene Konten schon vorher auseinander, bindet aber nichts', async () => {
    const { open, first, work, register, bindings } = setup()
    register([WORK, THIRD])
    const sessions = open()
    first.state.broken = true
    const ids = (await listed(sessions)).map(({ sessionId }) => sessionId)
    expect(new Set(ids).size).toBe(ids.length)
    expect(bindings.load()).toEqual([])
    const third = ids.find((id) => id.endsWith(both) && id !== both)!
    expect(sessions.accountOf?.(third)).toBe(THIRD.id)
    expect(sessions.attachPlace?.(third.slice(0, 8) as AttachId)).toEqual({ account: THIRD.id, attachId })
    first.state.broken = false
    await listed(sessions)
    expect(sessions.accountOf?.(both)).toBe('claude')
    expect(sessions.accountOf?.(third)).toBe(THIRD.id)
    expect(bindings.load().map(([, account]) => account)).toContain(THIRD.id)
    expect(work.state.broken).toBe(false)
  })

  it('lässt einem Konto, das Minimap dort schon fortgesetzt hat, seine ID', async () => {
    const { open, first } = setup()
    const sessions = open()
    first.state.broken = true
    await listed(sessions)
    await sessions.resumeInBackground(both, cwd)
    first.state.broken = false
    await listed(sessions)
    expect(sessions.accountOf?.(both)).toBe(WORK.id)
  })
})

describe('Konten kommen, gehen und fallen aus', () => {
  it('reicht mit einem Konto die Listen des SDK und der CLI unverändert weiter', async () => {
    const { open, register, first } = setup()
    register([])
    // Absichtlich nicht nach Zeit: Die App sortiert mit einem Konto nichts um.
    first.state.rows = [
      [both, 1],
      [onlyWork, 8]
    ]
    const value = [{ sessionId: both }] as never
    first.state.agents = value
    const sessions = open()
    expect((await listed(sessions)).map(({ sessionId }) => sessionId)).toEqual([both, onlyWork])
    const agents = await sessions.listAgents()
    expect(agents.ok && agents.value).toBe(value)
    expect(sessions.unreadAccounts?.()).toEqual([])
  })

  it('zeigt die übrigen, wenn ein Konto ausfällt, und nennt es', async () => {
    const { open, work, first } = setup()
    const sessions = open()
    work.state.broken = true
    expect(await listed(sessions)).toEqual([{ sessionId: both, summary: 'erstes' }])
    expect(sessions.unreadAccounts?.()).toEqual([WORK.id])
    const unread: string[] = []
    expect(await sessions.listAgents({ onUnreadAccount: (account) => unread.push(account) })).toMatchObject({
      ok: true
    })
    expect(unread).toEqual([WORK.id])
    // Wer nicht zuhört, bekommt nie eine unvollständige Liste.
    expect(await sessions.listAgents()).toMatchObject({ ok: false, failure: { message: 'arbeit' } })
    work.state.broken = false
    first.state.broken = true
    expect(await listed(sessions)).toHaveLength(2)
    expect(sessions.unreadAccounts?.()).toEqual(['claude'])
    work.state.broken = true
    expect(await sessions.listSessions()).toMatchObject({ ok: false })
  })

  it('reißt mit der Einzelabfrage eines ausgefallenen Kontos nicht die übrigen mit', async () => {
    const { open, work } = setup()
    const sessions = open()
    await listed(sessions)
    work.state.broken = true
    expect(await sessions.metadata.getSessionInfo(onlyWork)).toBeUndefined()
    expect(await sessions.metadata.getSessionInfo(both)).toMatchObject({ summary: 'erstes' })
  })

  it('nimmt die Sessions eines entfernten Kontos heraus und zeigt sie nach erneutem Hinzufügen wieder (Q13)', async () => {
    const { open, register, calls } = setup()
    const sessions = open()
    const second = await secondOf(sessions)
    register([])
    expect(await listed(sessions)).toEqual([{ sessionId: both, summary: 'erstes' }])
    expect(await sessions.resumeInBackground(second, cwd)).toMatchObject({ failure: { kind: 'account-missing' } })
    await expect(sessions.metadata.renameSession(second, 'Neu', cwd)).rejects.toThrow()
    await expect(sessions.metadata.archiveSession(onlyWork, cwd)).rejects.toThrow()
    expect(calls).toEqual([])
    register([AGAIN])
    expect(await secondOf(sessions)).toBe(second)
    expect(await listed(sessions)).toHaveLength(3)
    await sessions.metadata.renameSession(second, 'Neu', cwd)
    await sessions.metadata.archiveSession(onlyWork, cwd)
    expect(calls).toEqual([`arbeit.rename ${both}`, `arbeit.archive ${onlyWork}`])
  })

  it('nennt dem Kostenbuch die Ordner aller Konten erst, wenn jede ID ihr Konto hat', async () => {
    const { open, further, register } = setup()
    const sessions = open()
    const folders = await usageFoldersOf(FIRST, further, sessions)
    const second = await secondOf(sessions)
    expect(folders.map(({ folder: path, localId }) => [path, localId(both)])).toEqual([
      [FIRST, both],
      [WORK.folder, second]
    ])
    register([])
    expect((await usageFoldersOf(FIRST, further, sessions)).map(({ folder: path }) => path)).toEqual([FIRST])
  })

  it('nennt dem Kostenbuch ein schweigendes Konto als nicht lesbar', async () => {
    const { open, further, work } = setup()
    const silent = { ...further, agentOf: () => ({ ...work, answers: async () => false }) }
    const folders = await usageFoldersOf(FIRST, silent, open())
    expect(folders.map(({ silent: quiet }) => quiet)).toEqual([undefined, true])
  })
})

describe('Wächter über alle Konten', () => {
  it('liest jede Session aus dem Index ihres Kontos und übersetzt, was er nennt', async () => {
    const { open } = setup()
    const sessions = open()
    const second = await secondOf(sessions)
    const index = await sessions.metadata.watchTranscripts(() => {})
    const short = second.slice(0, 8)
    expect(await index.summaryOf(second)).toEqual({ lastMessage: `arbeit ${both}`, continuedIn: second })
    expect(await index.summaryOf(both)).toEqual({ lastMessage: `erstes ${both}`, continuedIn: both })
    expect(await index.historyOf(second)).toEqual({ value: [{ text: `arbeit ${both}` }] })
    expect(await index.canReadSingle(second)).toBe(true)
    expect(index.modifiedAt(second)).toBe('arbeit'.length)
    expect(await index.subagentsOf([second])).toEqual([{ id: both }])
    expect(await index.launchedFrom([second])).toBe(second)
    expect(await index.clearedFrom(second)).toBe(second)
    expect(await index.startedSessionsOf([second])).toEqual([{ attachId: short }])
    expect(await index.jobOf(second)).toBe(short)
    expect(await index.jobOf(both)).toBe(attachId)
    expect(index.neighboursOf([both, second]).toSorted()).toEqual([both, second].toSorted())
    expect(await index.subagentsOf([])).toEqual([{ id: '' }])
    index.close()
  })

  it('meldet Änderungen jedes Kontos mit der ID der App', async () => {
    const { open, first, work } = setup()
    const sessions = open()
    const changed = vi.fn()
    await sessions.metadata.watchTranscripts(changed)
    work.transcript({ sessionId: both, kind: 'session' } as never)
    first.transcript({ sessionId: both, kind: 'session' } as never)
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(2))
    const second = await secondOf(sessions)
    expect(changed.mock.calls.map(([change]) => change.sessionId).toSorted()).toEqual([both, second].toSorted())
    work.transcript()
    expect(changed).toHaveBeenLastCalledWith(undefined)
  })

  it('beginnt mit einem neuen Konto und endet mit dem entfernten, ohne die übrigen anzuhalten', async () => {
    const { open, register, first, work, calls, heard } = setup()
    register([])
    const sessions = open()
    const transcripts = vi.fn()
    const jobs = vi.fn()
    const index = await sessions.metadata.watchTranscripts(transcripts)
    const watching = await sessions.metadata.watchJobs(jobs)
    register([WORK])
    await vi.waitFor(() => expect(transcripts).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(jobs).toHaveBeenCalledOnce())
    await listed(sessions)
    expect(await index.summaryOf(onlyWork)).toMatchObject({ lastMessage: `arbeit ${onlyWork}` })
    work.job()
    first.job()
    expect(jobs).toHaveBeenCalledTimes(3)
    register([])
    await vi.waitFor(() => expect(transcripts).toHaveBeenCalledTimes(2))
    expect(calls).toEqual(['arbeit.jobs-close'])
    expect(work.index.close).toHaveBeenCalledOnce()
    expect(first.index.close).not.toHaveBeenCalled()
    expect(await index.summaryOf(onlyWork)).toEqual({})
    index.close()
    watching.close()
    expect(first.index.close).toHaveBeenCalledOnce()
    expect(heard.size).toBe(0)
  })

  it('wartet nur kurz auf den Wächter eines schweigenden Kontos und nimmt ihn später dazu', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const { open, work } = setup()
    const sessions = open()
    await listed(sessions)
    let answer = () => {}
    work.sessions.metadata.watchTranscripts = () => new Promise((resolve) => (answer = () => resolve(work.index)))
    const changed = vi.fn()
    const opening = sessions.metadata.watchTranscripts(changed)
    await vi.advanceTimersByTimeAsync(FOLDER_ANSWER_MS)
    const index = await opening
    expect(await index.summaryOf(both)).toMatchObject({ lastMessage: `erstes ${both}` })
    expect(await index.summaryOf(onlyWork)).toEqual({})
    expect(changed).not.toHaveBeenCalled()
    answer()
    await vi.advanceTimersByTimeAsync(0)
    expect(changed).toHaveBeenCalledExactlyOnceWith()
    expect(await index.summaryOf(onlyWork)).toMatchObject({ lastMessage: `arbeit ${onlyWork}` })
  })

  it('beendet alle, wenn der Wächter des ersten Kontos nicht beginnt', async () => {
    const { open, first, heard } = setup()
    first.sessions.metadata.watchJobs = async () => Promise.reject(new Error('kaputt'))
    await expect(open().metadata.watchJobs(() => {})).rejects.toThrow('kaputt')
    expect(heard.size).toBe(0)
  })
})
