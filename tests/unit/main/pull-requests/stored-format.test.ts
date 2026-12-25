/**
 * Was auf der Platte steht, bleibt gleich (azure-devops/09): Ein Datensatz und ein Profil mit GitHub gehen unverändert
 * durch Lesen und Schreiben, und die vorige Fassung liest beides. Die Schemas unten sind deren eingefrorene Kopie.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { writeRecord } from '@src/main/pull-requests/records'
import { parseRecord } from '@src/shared/pull-request-record'
import { combine, loadState, saveState } from '@src/main/pull-requests/state'
import { memoryAppData } from '@tests/fakes/app-data'

const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const text = v.nullable(v.string())

/** `githubSchema`, `noteSchema` und `pullRequestSchema` aus `src/shared/pull-requests.ts` vor azure-devops/09. */
const previousPullRequest = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  stage: v.nullable(v.picklist(['ideation', 'design', 'refinement', 'in-development', 'in-review'])),
  assignees: v.optional(v.array(v.string()), []),
  branch: text,
  base: text,
  worktree: text,
  contextId: text,
  github: v.nullable(
    v.object({
      signals: v.exactOptional(
        v.object({
          ci: v.picklist(['failed', 'pending', 'passed', 'unknown']),
          requested: v.boolean(),
          changesRequested: v.boolean(),
          unresolved: v.number(),
          partial: v.boolean()
        })
      ),
      number: v.number(),
      url: v.string(),
      draft: v.boolean(),
      head: v.string(),
      labels: v.array(v.string()),
      author: v.string(),
      repository: v.string()
    })
  ),
  merged: v.boolean(),
  closed: v.boolean(),
  blockers: v.array(v.string()),
  tickets: v.array(v.string()),
  favorite: v.boolean(),
  notes: v.array(v.object({ text: v.string(), head: v.string(), createdAt: v.number(), resolved: v.boolean() })),
  approval: text,
  local: v.boolean()
})
/** `localSchema` aus `src/main/pull-requests/state.ts` vor azure-devops/09, ohne die Felder mit Vorgabe. */
const previousState = v.object({
  revision: v.number(),
  syncedAt: v.nullable(v.number()),
  login: text,
  order: v.array(v.string()),
  remote: v.array(previousPullRequest),
  personal: v.record(v.string(), v.object({ favorite: v.boolean(), approval: text, contextId: text }))
})

const github = {
  signals: { ci: 'passed', requested: true, changesRequested: false, unresolved: 2, partial: false },
  number: 7,
  url: 'https://github.com/x/y/pull/7',
  draft: true,
  head,
  labels: ['stage:design', 'contributor:Kim'],
  author: 'Alex',
  repository: 'x/y'
}
const remote = {
  id: 'github-x--y-7',
  title: 'CSV',
  description: 'Text',
  stage: 'design',
  assignees: ['Kim'],
  branch: 'feature/csv',
  base: 'main',
  worktree: null,
  contextId: null,
  github,
  merged: false,
  closed: false,
  blockers: [],
  tickets: [],
  favorite: false,
  notes: [],
  approval: null,
  local: false
}
const note = { text: 'Offen', head, createdAt: 3, resolved: false }
const stored = {
  revision: 4,
  selections: {},
  pending: {},
  integrated: [],
  syncedAt: 1,
  login: 'Kim',
  order: [remote.id],
  favoriteOrder: [remote.id],
  remote: [remote, { ...remote, id: 'ohne', github: null }],
  personal: {
    [remote.id]: {
      favorite: true,
      sessions: ['s'],
      notes: [note],
      approval: head + ':' + base,
      approvedAt: 5,
      assignments: [],
      contextId: null,
      stage: 'design'
    }
  }
}

function profileWith(state: unknown) {
  const profile = jsonPullRequests(memoryAppData().appData)
  expect(profile.records.change(() => ({ projekt: state }))).toBe('saved')
  return profile
}

describe('Gespeichertes Profil', () => {
  it('schreibt den Stand von GitHub so zurück, wie er gelesen wurde', () => {
    const profile = profileWith(stored)
    expect(saveState(profile, 'projekt', loadState(profile, 'projekt')!)).toBe(true)
    expect(profile.records.read()).toEqual({ value: { projekt: { ...stored, revision: 5 } } })
  })
  it('hält PRs von Azure DevOps vor der vorigen Fassung verborgen und liest sie selbst wieder', () => {
    const profile = profileWith(stored)
    const state = loadState(profile, 'projekt')!
    const { signals: _signals, ...fields } = github
    const azure = {
      ...state.remote[0]!,
      id: 'azure',
      platform: { ...fields, kind: 'azure-devops' as const, repository: 'nordlicht/App/app', own: true }
    }
    expect(saveState(profile, 'projekt', { ...state, remote: [...state.remote, azure] })).toBe(true)
    const read = profile.records.read()
    const written = 'value' in read ? read.value?.['projekt'] : undefined
    expect(v.parse(previousState, written).remote.map((pr) => pr.id)).toEqual([remote.id, 'ohne'])
    expect(loadState(profile, 'projekt')?.remote).toEqual([...state.remote, azure])
  })
  it('bleibt für die vorige Fassung lesbar', () => {
    const profile = profileWith(stored)
    saveState(profile, 'projekt', loadState(profile, 'projekt')!)
    const read = profile.records.read()
    const written = 'value' in read ? read.value?.['projekt'] : undefined
    expect(v.safeParse(previousState, written).success).toBe(true)
    expect(v.parse(previousState, written).remote[0]?.github).toEqual(github)
  })
  it('behält Stern, Rang, Befunde und Freigabe', () => {
    const state = loadState(profileWith(stored), 'projekt')!
    const item = combine(state, []).find((p) => p.id === remote.id)
    expect(item).toMatchObject({ favorite: true, notes: [note], approval: head + ':' + base })
    expect(state.order).toEqual([remote.id])
  })
})

const record = `---
schema_version: 3
created_at: 2026-01-01T00:00:00.000Z
claim:
  status: open
  since: null
collaborators: []
worktree: null
id: csv
title: CSV
stage: design
branch: feature/csv
base: main
arbeitsstand: null
blocked_by: []
github:
  number: 7
  url: https://github.com/x/y/pull/7
  state: open
  author: Alex
  head_sha: ${head}
  head_repository: x/y
  draft: true
  labels:
    - stage:design
  assignees:
    - Kim
  merged_at: null
  extra: bleibt
local_merged_at: null
updated_at: 2026-01-01T00:00:00.000Z
---

# CSV

\`csv\` · [#7](https://github.com/x/y/pull/7) · Stufe: design

Text

## Kommentare
`

describe('Datensatz mit GitHub', () => {
  it('hat nach dem Speichern dieselben Felder und denselben Text', () => {
    const parsed = parseRecord(record)!
    const written = writeRecord(parsed.item, parsed).replace(
      /^updated_at: .*$/m,
      'updated_at: 2026-01-01T00:00:00.000Z'
    )
    expect(written).toBe(record)
  })
})
