import { createHash } from 'node:crypto'
import { readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

const hash = (text) => createHash('sha256').update(text).digest('hex')

/** Gleiche Festlegungen wie der saubere Worktree in 24, mit einem abgeschlossenen Lauf im Profil. */
function seriesProof(environment, path, text) {
  const head = 'b'.repeat(40)
  const spec = '# Alpha\n'
  const original = {
    format: 1,
    path,
    hash: hash(text),
    startedAt: 1,
    title: 'Geführt',
    description: '',
    criteria: ['Farbe'],
    plans: [{ kind: 'standard', expectation: 'Blau', reference: { kind: 'workflow', id: 'check', version: 'v1' } }],
    sections: [],
    commit: head,
    sources: [{ path: '.scratch/alpha/spec.md', text: spec, hash: hash(spec) }]
  }
  const version = { id: 'check', version: 'v1' }
  const runId = 'series-check'
  const box = { x: 0, y: 0, width: 20, height: 30 }
  const state = {
    runId,
    workflowId: version.id,
    version: version.version,
    revision: 1,
    sequence: 1,
    steps: 2,
    limits: { maxSteps: 10, maxParallel: 1 },
    values: {},
    initial: {},
    status: 'completed',
    completed: ['s', 'e'],
    tokens: [],
    pending: []
  }
  const run = {
    runId,
    review: { ...version, path, index: 0, head, hash: hash(text) },
    approved: { ...version, file: 'check.json', permissions: [] },
    definition: {
      ...version,
      name: 'Prüfung',
      nodes: [
        { ...box, id: 's', kind: 'start' },
        { ...box, id: 'e', kind: 'end' }
      ],
      lanes: [],
      flows: [{ id: 'one', sourceId: 's', targetId: 'e' }]
    },
    checkpoints: [{ sequence: 1, at: 1, kind: 'start', issued: [], state }]
  }
  return { original, entry: { environment, run } }
}
async function replace(file, add) {
  const before = await readFile(file, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  await writeFile(file, JSON.stringify(add(JSON.parse(before ?? '{}'))))
  return () => (before === undefined ? rm(file, { force: true }) : writeFile(file, before))
}
export async function withSeriesProof(profile, environment, path, text, check) {
  const { original, entry } = seriesProof(environment, path, text)
  const undo = await replace(join(profile, 'workflow-assignments.json'), (data) => ({
    ...data,
    [JSON.stringify([environment, path])]: original
  }))
  try {
    const restore = await replace(join(profile, 'workflow-runs.json'), (data) => ({
      ...data,
      runs: [...(data.runs ?? []), entry]
    }))
    try {
      await check()
    } finally {
      await restore()
    }
  } finally {
    await undo()
  }
}
