/** Lokale Codex-Retro. Nur Zähler und Zuordnung im Speicher halten, keine Gesprächsinhalte ausgeben. */
import { createReadStream } from 'node:fs'
import { opendir } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { createInterface } from 'node:readline'
import * as v from 'valibot'
import { parseJson } from './ci-failures.mjs'
import { branchOfPr, type PrRef } from './pr-sessions.mjs'

type Options = { home: string; remote: string; roots: string[]; pr: PrRef; since?: number | undefined }
const date = v.pipe(v.string(), v.transform(Date.parse), v.finite())
const text = v.pipe(v.string(), v.nonEmpty())
const meta = v.object({
  type: v.literal('session_meta'),
  payload: v.object({
    id: text,
    cwd: text,
    timestamp: date,
    git: v.nullish(v.object({ branch: v.nullish(text), repository_url: v.nullish(text) })),
    forked_from_id: v.nullish(text),
    source: v.optional(v.unknown())
  })
})
const spawn = v.object({ subagent: v.object({ thread_spawn: v.object({ parent_thread_id: text }) }) })
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const tokens = v.pipe(
  v.object({ input_tokens: count, cached_input_tokens: count, output_tokens: count }),
  v.check((t) => t.cached_input_tokens <= t.input_tokens)
)
const event = v.object({
  type: text,
  timestamp: v.optional(v.unknown()),
  payload: v.object({
    type: v.optional(v.unknown()),
    info: v.optional(v.unknown()),
    model: v.optional(v.unknown())
  })
})
const usage = v.object({ total_token_usage: tokens, last_token_usage: v.nullish(tokens) })

function empty() {
  return { uncached: 0, cached: 0, output: 0 }
}
function totals() {
  return { ...empty(), sessions: 0, children: 0, gaps: 0, resets: 0, modelChanges: 0 }
}
type Totals = ReturnType<typeof totals>
type Session = {
  id: string
  parent: string | undefined
  branch: string
  start: number
  last: number
  previous: ReturnType<typeof empty>
  model: string
  stats: Totals
}

function repository(url: string) {
  return url
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/\.git\/?$/, '')
    .replace(/\/$/, '')
}
function matches(m: v.InferOutput<typeof meta>['payload'], options: Options) {
  const remote = m.git?.repository_url
  if (remote && options.remote) return repository(remote) === repository(options.remote)
  return (
    isAbsolute(m.cwd) &&
    options.roots.some((root) => {
      const path = relative(root, m.cwd)
      return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)
    })
  )
}
function sessionOf(value: unknown, options: Options) {
  const parsed = v.safeParse(meta, value)
  if (!parsed.success) return undefined
  const m = parsed.output.payload
  if (!matches(m, options)) return null
  const child = v.safeParse(spawn, m.source)
  const parent = child.success ? child.output.subagent.thread_spawn.parent_thread_id : (m.forked_from_id ?? undefined)
  return {
    id: m.id,
    parent,
    branch: m.git?.branch ?? '',
    start: m.timestamp,
    last: 0,
    previous: empty(),
    model: '',
    stats: totals()
  }
}

/** Nur Differenzen seit der Zeitgrenze. Nach einem Rücksprung beginnt eine neue Zählung. */
function addReading(s: Session, data: v.InferOutput<typeof usage>, time: number, since: number) {
  const reading = data.total_token_usage
  const next = {
    uncached: reading.input_tokens - reading.cached_input_tokens,
    cached: reading.cached_input_tokens,
    output: reading.output_tokens
  }
  const inherited = !s.last && s.parent && data.last_token_usage
  const prev = s.previous
  s.previous = next
  s.last = time
  if (time < since) return
  // Ein Fork kann im ersten Gesamtstand bereits die Arbeit des Elternlaufs enthalten.
  if (inherited && inherited.input_tokens < reading.input_tokens) {
    s.stats.uncached += inherited.input_tokens - inherited.cached_input_tokens
    s.stats.cached += inherited.cached_input_tokens
    s.stats.output += inherited.output_tokens
    s.stats.gaps++
    return
  }
  const reset = hasReset(prev, next)
  if (reset) s.stats.resets++
  const base = reset ? empty() : prev
  s.stats.uncached += next.uncached - base.uncached
  s.stats.cached += next.cached - base.cached
  s.stats.output += next.output - base.output
}
function hasReset(prev: Session['previous'], next: Session['previous']) {
  return next.uncached < prev.uncached || next.cached < prev.cached || next.output < prev.output
}

function observeModel(s: Session, model: unknown, time: number, since: number) {
  if (typeof model !== 'string') return
  if (s.model && s.model !== model && time >= since) s.stats.modelChanges++
  s.model = model
}

function observe(s: Session, value: unknown, since: number) {
  const parsed = v.safeParse(event, value)
  if (!parsed.success) {
    s.stats.gaps++
    return
  }
  const { type, timestamp, payload } = parsed.output
  const time = v.safeParse(date, timestamp)
  if (time.success && time.output < s.start) return
  if (type === 'turn_context') return observeModel(s, payload.model, time.success ? time.output : since, since)
  if (type !== 'event_msg' || payload.type !== 'token_count') return
  observeUsage(s, payload.info, time.success ? time.output : undefined, since)
}

function observeUsage(s: Session, info: unknown, time: number | undefined, since: number) {
  if (info === null) return
  const data = v.safeParse(usage, info)
  if (time === undefined || !data.success) {
    s.stats.gaps++
    return
  }
  addReading(s, data.output, time, since)
}
async function readSession(file: string, options: Options) {
  const stream = createReadStream(file)
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  let session: Session | undefined
  try {
    for await (const line of lines) {
      if (!line.trim()) continue
      if (!session) {
        const first = sessionOf(parseJson(line), options)
        if (!first) return first
        session = first
      } else if (line.includes('"token_count"') || line.includes('"turn_context"') || !line.trimEnd().endsWith('}')) {
        observe(session, parseJson(line), options.since ?? 0)
      }
    }
    return session
  } finally {
    lines.close()
    stream.destroy()
  }
}

type Scan = { sessions: Map<string, Session>; duplicates: number; unreadable: number }

/** Wenn der Lauf auch im Archiv liegt, gewinnt die Kopie mit dem jüngsten Messwert. */
function remember(state: Scan, session: Session | null | undefined) {
  if (session === undefined) state.unreadable++
  if (!session) return
  const known = state.sessions.get(session.id)
  if (known) state.duplicates++
  if (!known || session.last > known.last) state.sessions.set(session.id, session)
}

async function scan(dir: string, options: Options, state: Scan) {
  const folder = await opendir(dir).catch((error) => {
    if (error.code !== 'ENOENT') state.unreadable++
  })
  if (!folder) return
  for await (const entry of folder) {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) await scan(file, options, state)
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue
    const session = await readSession(file, options).catch(() => undefined)
    remember(state, session)
  }
}

/** Folge den Eltern nur bis zur Wurzel, einer Lücke oder einem Zyklus. */
function family(session: Session, sessions: Map<string, Session>) {
  const seen = new Set<string>()
  const branches = new Set<string>()
  let current: Session | undefined = session
  while (current) {
    if (seen.has(current.id)) return undefined
    seen.add(current.id)
    if (current.branch) branches.add(current.branch)
    if (!current.parent) return { branches, complete: true }
    current = sessions.get(current.parent)
  }
  return { branches, complete: false }
}

/** Reine Fremdarbeit überspringen, gemischte oder unvollständige Familien getrennt ausweisen. */
function bucket(session: Session, sessions: Map<string, Session>, pr: PrRef) {
  const group = family(session, sessions)
  if (!group || !group.branches.size) return 'unclear'
  const matches = [...group.branches].filter((branch) => branchOfPr(branch, pr))
  if (!matches.length) return undefined
  if (!group.complete || matches.length !== group.branches.size) return 'unclear'
  return 'branch'
}

function includeSession(target: Totals, session: Session) {
  target.sessions++
  if (session.parent) target.children++
  if (!session.last) target.gaps++
  for (const field of ['uncached', 'cached', 'output', 'gaps', 'resets', 'modelChanges'] as const)
    target[field] += session.stats[field]
}

/** Pro ID die jüngste Kopie aus aktiven und archivierten Sitzungen auswerten. */
export async function codexReport(options: Options) {
  const scanState: Scan = { sessions: new Map(), duplicates: 0, unreadable: 0 }
  for (const name of ['sessions', 'archived_sessions']) await scan(join(options.home, name), options, scanState)
  const { sessions, duplicates, unreadable } = scanState
  const report = { branch: totals(), unclear: totals(), duplicates, unreadable }
  for (const session of sessions.values()) {
    if ((session.last || session.start) < (options.since ?? 0)) continue
    const key = bucket(session, sessions, options.pr)
    if (key) includeSession(report[key], session)
  }
  return report
}

/** Dieselben Zähler wie im optionalen JSON-Abschnitt. */
export function formatCodex(report: Awaited<ReturnType<typeof codexReport>>) {
  function row(label: string, t: Totals) {
    return `${label}: ${t.sessions} Sitzungen (davon ${t.children} mit Eltern), Eingabe ungecacht ${t.uncached}, Cache ${t.cached}, Ausgabe ${t.output}, Lücken ${t.gaps}, Rücksetzungen ${t.resets}, Modellwechsel ${t.modelChanges}`
  }
  return [
    'Codex · Tokens, Zuordnung geschätzt',
    row('Startbranch / Familie', report.branch),
    row('Unklar im Projekt', report.unclear),
    `Doppelte Dateien ${report.duplicates}, unlesbar ${report.unreadable}`
  ].join('\n')
}
