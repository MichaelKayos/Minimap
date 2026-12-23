import * as v from 'valibot'
import { oid } from '../git-cli/publish-status'

type Read = (path: string) => Promise<unknown>
const id = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const sha = v.pipe(v.string(), v.regex(oid))
const note = v.object({
  id,
  user: v.nullable(v.object({ login: v.string() })),
  body: v.string(),
  in_reply_to_id: v.nullish(id)
})
const patch = v.object({ filename: v.string(), patch: v.string(), additions: count, deletions: count })
const commit = v.object({ sha, commit: v.object({ message: v.string() }) })
const run = v.object({ id, name: v.string(), status: v.string(), conclusion: v.nullable(v.string()), head_sha: sha })
const results = v.object({ total_count: count, check_runs: v.array(run) })
const status = v.object({ id, context: v.string(), state: v.string() })
const combined = v.object({ total_count: count, sha, statuses: v.array(status) })
const counts = v.object({ changed_files: count, commits: count, additions: count, deletions: count })
const comments = v.object({ comments: count, review_comments: count })

// GitHub begrenzt PR-Dateien und Commitlisten auch mit Paginierung. Eine abgeschnittene
// oder doppelte Seite ist kein gültiger Nachweis für eine Prüfung.
async function pages<T>(
  read: (page: number) => Promise<T[] | undefined>,
  key: (x: T) => string | number,
  max: number,
  expected?: number
) {
  if (expected !== undefined && expected > max) return
  const seen = new Map<string | number, T>()
  for (let page = 1; seen.size <= max; page++) {
    const rows = await read(page)
    if (!rows) return
    if (!appendPage(rows, key, seen)) return
    if (rows.length < 100 || seen.size === expected) break
  }
  return completePages(seen, max, expected)
}

function completePages<T>(seen: Map<string | number, T>, max: number, expected?: number) {
  if (seen.size > max || seen.size !== (expected ?? seen.size)) return
  return [...seen.values()]
}
function appendPage<T>(rows: T[], key: (x: T) => string | number, seen: Map<string | number, T>) {
  if (rows.length > 100) return false
  const count = seen.size
  for (const row of rows) seen.set(key(row), row)
  return seen.size === count + rows.length
}
function collection<T extends v.GenericSchema>(
  read: Read,
  path: string,
  schema: T,
  key: (value: v.InferOutput<T>) => string | number,
  expected: number,
  max: number
) {
  return pages(
    async (page) => {
      const data = v.safeParse(v.array(schema), await read(path + '?per_page=100&page=' + page))
      return data.success ? data.output : undefined
    },
    key,
    max,
    expected
  )
}

export async function reviewNotes(read: Read, root: string, number: number, row: unknown) {
  if (!v.is(comments, row)) return
  const [thread, inline] = await Promise.all([
    collection(read, root + 'issues/' + number + '/comments', note, (n) => n.id, row.comments, 10000),
    collection(read, root + 'pulls/' + number + '/comments', note, (n) => n.id, row.review_comments, 10000)
  ])
  if (!thread || !inline) return
  return { inline, comments: [...thread, ...inline].map((c) => (c.user?.login ?? '—') + ' · ' + c.body) }
}

function complete(files: v.InferOutput<typeof patch>[], stats: v.InferOutput<typeof counts>) {
  let added = 0,
    deleted = 0
  for (const file of files) {
    if (!file.patch.startsWith('@@ ')) return false
    const lines = file.patch.split('\n')
    if (lines.filter((l) => l.startsWith('+')).length !== file.additions) return false
    if (lines.filter((l) => l.startsWith('-')).length !== file.deletions) return false
    added += file.additions
    deleted += file.deletions
  }
  return added === stats.additions && deleted === stats.deletions
}
export async function remoteDiff(read: Read, path: string, row: unknown) {
  if (!v.is(counts, row)) return
  const [files, history] = await Promise.all([
    collection(read, path + '/files', patch, (f) => f.filename, row.changed_files, 3000),
    collection(read, path + '/commits', commit, (c) => c.sha, row.commits, 250)
  ])
  if (!files || !history || !complete(files, row)) return
  return {
    diff: files.map((f) => f.filename + '\n' + f.patch).join('\n'),
    commits: history.map((c) => c.sha.slice(0, 8) + ' ' + c.commit.message)
  }
}

async function checkPages(read: Read, root: string, head: string) {
  let total: number | undefined
  const data = await pages<v.InferOutput<typeof run>>(
    async (page) => {
      const value = await read(root + '/check-runs?per_page=100&page=' + page)
      if (!v.is(results, value)) return
      total ??= value.total_count
      if (total !== value.total_count || value.check_runs.some((r) => r.head_sha !== head)) return
      return value.check_runs
    },
    (r) => r.id,
    10000
  )
  return data?.length === total ? data : undefined
}

async function statusPages(read: Read, root: string, head: string) {
  let total: number | undefined
  const data = await pages<v.InferOutput<typeof status>>(
    async (page) => {
      const value = await read(root + '/status?per_page=100&page=' + page)
      if (!v.is(combined, value) || value.sha !== head) return
      total ??= value.total_count
      if (total !== value.total_count) return
      return value.statuses
    },
    (r) => r.id,
    10000
  )
  return data?.length === total ? data : undefined
}
export async function ciState(read: Read, root: string, head: string) {
  const path = root + 'commits/' + head
  const [jobs, contexts] = await Promise.all([checkPages(read, path, head), statusPages(read, path, head)])
  if (!jobs || !contexts) return
  const checks = [
    ...jobs.map((c) => c.name + ' · ' + (c.conclusion ?? c.status)),
    ...contexts.map((c) => c.context + ' · ' + c.state)
  ]
  const checksPassed =
    checks.length > 0 &&
    jobs.every((c) => c.status === 'completed' && c.conclusion === 'success') &&
    contexts.every((c) => c.state === 'success')
  return { checks, checksPassed }
}
