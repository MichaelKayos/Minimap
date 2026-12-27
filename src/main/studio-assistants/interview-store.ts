import type { ResearchProfile } from '../ports/research-profile'
import type { AbsolutePath } from '../../shared/brands'
import {
  type InterviewState,
  type InterviewFailure,
  type Interview,
  type Initiative
} from '../../shared/contract/interviews'

import type { Folder } from '../ports/research-profile'
function initial(path: AbsolutePath): Folder {
  return {
    path,
    revision: 0,
    state: { interviews: [], defaultActor: 'alex', initiative: { alex: 'active', robin: 'active', sam: 'note' } },
    grants: {}
  }
}

function loadFolder(data: ResearchProfile, path: AbsolutePath) {
  const read = data.interviews()
  if ('reason' in read) return read
  const { folders } = read.value
  const own = folders.find((f) => f.path === path) ?? initial(path)
  if (!folders.includes(own)) folders.push(own)
  return { own, save: read.save }
}

function writeFolder(save: () => 'saved' | 'conflict' | 'failed'): { saved: true } | InterviewFailure {
  const result = save()
  return result === 'saved' ? { saved: true } : { reason: result }
}

type Snapshot = { revision: number; state: InterviewState }

function retainGrants(own: Folder, state: InterviewState) {
  const next = new Map(state.interviews.map((t) => [t.id, t]))
  for (const id of Object.keys(own.grants)) {
    const before = own.state.interviews.find((t) => t.id === id)
    const after = next.get(id)
    if (!before || !after || before.actor !== after.actor || before.turns[0]?.text !== after.turns[0]?.text)
      delete own.grants[id]
  }
}

function acceptsTurn(talk: Interview, critique: boolean) {
  if (critique) return !talk.pending && talk.turns.length > 0
  return talk.pending && talk.turns.at(-1)?.role === 'user'
}

/** Freigaben gehören ausschließlich dem Hauptprozess. Der Renderer erhält nur den Arbeitsstand. */
export function interviewStore(data: ResearchProfile, path: AbsolutePath) {
  function load(): Snapshot | InterviewFailure {
    const result = loadFolder(data, path)
    if ('reason' in result) return result
    const { state, revision } = result.own
    return { state, revision }
  }
  function save({ state, revision }: Snapshot): { revision: number } | InterviewFailure {
    const result = loadFolder(data, path)
    if ('reason' in result) return result
    const { own, save: persist } = result
    if (own.revision !== revision) return { reason: 'conflict' }
    retainGrants(own, state)
    own.state = state
    own.revision++
    const written = writeFolder(persist)
    return 'reason' in written ? written : { revision: own.revision }
  }
  function authorize(
    id: string,
    provider: string,
    revision: number,
    approve: boolean,
    critique: boolean
  ):
    | {
        talk: Interview
        initiative: Initiative
        approved: boolean
      }
    | InterviewFailure {
    const result = loadFolder(data, path)
    if ('reason' in result) return result
    const { own, save: persist } = result
    if (own.revision !== revision) return { reason: 'conflict' } as const
    const talk = own.state.interviews.find((t) => t.id === id)
    if (!talk || !acceptsTurn(talk, critique)) return { reason: 'invalid' }
    if (approve) {
      own.grants[id] = provider
      const written = writeFolder(persist)
      if ('reason' in written) return written
    }
    return { talk, initiative: own.state.initiative[talk.actor], approved: own.grants[id] === provider }
  }
  return { load, save, authorize }
}
