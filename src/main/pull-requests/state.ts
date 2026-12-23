import * as v from 'valibot'
import { pullRequestSchema, type PullRequest, type PrSnapshot } from '../../shared/pull-requests'
import type { PullRequestProfile } from '../ports/pull-request-profile'

const localSchema = v.object({
  revision: v.number(),
  selections: v.optional(
    v.record(
      v.string(),
      v.object({
        contextId: v.string(),
        branch: v.string(),
        paths: v.array(v.string()),
        managed: v.optional(v.array(v.string()))
      })
    ),
    {}
  ),
  pending: v.optional(v.record(v.string(), v.string()), {}),
  integrated: v.optional(v.array(v.string()), []),
  syncedAt: v.nullable(v.number()),
  login: v.nullable(v.string()),
  order: v.array(v.string()),
  favoriteOrder: v.optional(v.array(v.string()), []),
  remote: v.array(pullRequestSchema),
  personal: v.record(
    v.string(),
    v.object({
      favorite: v.boolean(),
      sessions: v.optional(v.array(v.string()), []),
      notes: pullRequestSchema.entries.notes,
      approval: v.nullable(v.string()),
      approvedAt: v.nullish(v.number(), null),
      assignments: pullRequestSchema.entries.assignments,
      contextId: v.nullable(v.string()),
      stage: pullRequestSchema.entries.stage
    })
  )
})
export type ProjectState = v.InferOutput<typeof localSchema>

export function loadState(profile: PullRequestProfile, project: string): ProjectState | undefined {
  const read = profile.records.read()
  if ('reason' in read) return
  const stored = read.value?.[project]
  if (stored === undefined)
    return {
      revision: 0,
      selections: {},
      pending: {},
      integrated: [],
      order: [],
      favoriteOrder: [],
      remote: [],
      personal: {},
      syncedAt: null,
      login: null
    }
  const decoded = v.safeParse(localSchema, stored)
  if (decoded.success) return decoded.output
}

export function saveState(profile: PullRequestProfile, project: string, state: ProjectState) {
  const saved = profile.records.change((raw) => {
    const value = v.safeParse(v.record(v.string(), v.unknown()), raw ?? {})
    if (!value.success) return
    const prev = value.output[project]
    if (prev !== undefined) {
      const decoded = v.safeParse(localSchema, prev)
      if (!decoded.success || decoded.output.revision !== state.revision) return
    }

    return { ...value.output, [project]: { ...state, revision: state.revision + 1 } }
  })
  if (saved === 'saved') state.revision++
  return saved === 'saved'
}

export function reorder(order: string[], ids: string[]) {
  const selected = new Set(ids)
  if (selected.size !== ids.length) return
  let i = 0
  const next = order.map((id) => (selected.has(id) ? ids[i++]! : id))
  return i === ids.length ? next : undefined
}

function linkKey(p: PullRequest) {
  return p.github?.repository ? p.github.repository.toLowerCase() + '#' + p.github.number : undefined
}

export function remember(state: ProjectState, p: PullRequest) {
  const { favorite, approval, notes, contextId, stage } = p
  state.personal[p.id] = {
    favorite,
    approval,
    notes,
    contextId,
    stage,
    sessions: p.sessions ?? [],
    approvedAt: p.approvedAt ?? null,
    assignments: p.assignments ?? []
  }
}

/** Bei einer Kopplung gehören Sterne und offene Befunde beider IDs weiter zum Inkrement. */
export function joinIdentity(state: ProjectState, p: PullRequest) {
  const key = linkKey(p)
  if (!key) return
  const linked = state.remote.find((other) => linkKey(other) === key)
  if (!linked || linked.id === p.id) return
  const saved = state.personal[linked.id]
  if (saved) {
    p.favorite ||= saved.favorite
    const seen = new Set(p.notes.map((n) => JSON.stringify(n)))
    p.notes.push(...saved.notes.filter((n) => !seen.has(JSON.stringify(n))))
    p.sessions = [...new Set([...(p.sessions ?? []), ...saved.sessions])]
    delete state.personal[linked.id]
  }
  if (state.favoriteOrder.includes(linked.id))
    state.favoriteOrder = state.favoriteOrder.filter((id) => id !== p.id).map((id) => (id === linked.id ? p.id : id))
  if (state.order.includes(linked.id)) {
    state.order = state.order.filter((id) => id !== p.id).map((id) => (id === linked.id ? p.id : id))
  }
}
function personalCopy(state: ProjectState, p: PullRequest): PullRequest {
  const personal = state.personal[p.id]
  const item = {
    ...p,
    merged: p.merged || state.integrated.includes(p.id),
    closed: p.closed || state.integrated.includes(p.id)
  }
  if (!personal) return item
  const { favorite, notes, approval, sessions, approvedAt, assignments = [] } = personal
  return p.local
    ? { ...item, favorite, notes: [...notes], approval, sessions, approvedAt, assignments }
    : { ...item, ...personal }
}

export function combine(state: ProjectState, local: PullRequest[]): PullRequest[] {
  const remote = new Map(state.remote.map((p) => [linkKey(p), p]))
  const items = local.map((row) => {
    const p = personalCopy(state, row)
    const key = linkKey(p)
    if (!key) return p
    const linked = remote.get(key)
    if (!linked) return p
    remote.delete(key)
    joinIdentity(state, p)
    remember(state, p)
    return {
      ...p,
      assignees: linked.assignees,
      github: linked.github,
      merged: p.merged || linked.merged,
      closed: p.closed || linked.closed
    }
  })
  const known = new Set(items.map((item) => item.id))
  for (const p of remote.values()) if (!known.has(p.id)) items.push(personalCopy(state, p))
  return items
}

export function snapshot(state: ProjectState, items: PullRequest[], invalid: number, revision: number): PrSnapshot {
  const rank = new Map(state.order.map((id, i) => [id, i]))
  const position = (p: PullRequest) => (p.closed || p.merged ? Infinity : (rank.get(p.id) ?? rank.size))
  items.sort((a, b) => position(a) - position(b))
  for (const item of items) {
    const selection = state.selections[item.id]
    if (selection) item.scheduledTickets = confirmedPaths(item, selection)
  }
  const favorites = new Set(items.filter((p) => p.favorite).map((p) => p.id))
  const favoriteOrder = state.favoriteOrder.filter((id) => favorites.delete(id))
  favoriteOrder.push(...favorites)
  return { items, favoriteOrder, revision, invalid, syncedAt: state.syncedAt, login: state.login }
}
function confirmedPaths(item: PullRequest, selection: ProjectState['selections'][string]) {
  if (item.closed || item.merged || item.branch !== selection.branch || item.contextId !== selection.contextId)
    return []
  const selected = new Set(selection.paths)
  return item.tickets.filter((path) => selected.has(path))
}

export function pruneSelection(state: ProjectState, p: PullRequest) {
  const selection = state.selections[p.id]
  if (selection) {
    selection.paths = confirmedPaths(p, selection)
    selection.managed = [...p.tickets]
  }
}
