import * as v from 'valibot'
import { createHash } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import { asObject, isRecord } from '../../shared/util/as-object'
import { assignment, type Assignment } from '../../shared/workflow/assignment'
import { sessionPhase } from '../../shared/workflow/board'
import { readTicket } from '../../shared/workflow/markdown'
import type { Ticket, WorkflowConfig } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import { ticketTarget } from '../../shared/workflow/write-plan'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { GitCli } from '../ports/git-cli'
import type { BoardState } from './board'
import { copyOfTicket } from './worktree-board'

type Source = Assignment['sources'][number]
const file = APP_FILES.assignments
const keyOf = (environment: AbsolutePath, path: string) => JSON.stringify([environment, path])
async function source(files: EnvironmentFiles, base: AbsolutePath, path: string): Promise<Source> {
  const entry = relativePath(path)
  if (entry) {
    const read = await files.readText(base, entry)
    if (!('reason' in read)) return { path, text: read.text, hash: read.version }
    if (read.reason === 'not-text' || read.reason === 'too-large') {
      const bytes = await files.readBytes(base, entry, 5_000_000)
      if (!('reason' in bytes)) return { path, text: null, hash: createHash('sha256').update(bytes.data).digest('hex') }
    }
  }
  return { path, text: null, hash: null }
}

async function sourcesOf(files: EnvironmentFiles, base: AbsolutePath, ticket: Ticket) {
  const spec = ticket.path.split('/').slice(0, -2).join('/') + '/spec.md'
  const sources: Source[] = []
  // Die optionale Spezifikation ist nur dann Teil des Auftrags, wenn sie existiert oder ausdrücklich verknüpft ist.
  let remaining = 4_000_000
  for (const path of new Set([spec, ...ticket.references])) {
    const item =
      remaining > 0 && sources.length < 100 ? await source(files, base, path) : { path, text: null, hash: null }
    if (path === spec && item.hash === null && !ticket.references.includes(path)) continue
    remaining -= item.text?.length ?? 0
    sources.push(item)
  }
  return sources
}

/** Ein Auftrag älter als ein halbes Jahr gehört zu keiner laufenden Prüfung mehr. */
const RETENTION_MS = 183 * 86_400_000
/** Die Datei wird bei jedem Lesen ganz geparst: Über dieser Größe fallen die ältesten Aufträge weg. */
const MAX_BYTES = 32_000_000

function startedAt(value: unknown) {
  return isRecord(value) && typeof value['startedAt'] === 'number' ? value['startedAt'] : undefined
}

/** Entfernt alte Aufträge und hält die Datei klein. Der neue Auftrag bleibt immer; Unbekanntes bleibt unberührt. */
export function prunedAssignments(entries: Record<string, unknown>, keep: string, now: number) {
  const dated = Object.entries(entries)
    .flatMap(([key, value]) => {
      const at = startedAt(value)
      return at === undefined || key === keep ? [] : [{ key, at, size: JSON.stringify(value).length }]
    })
    .sort((a, b) => b.at - a.at)
  const next = { ...entries }
  let total = JSON.stringify(entries[keep] ?? null).length
  for (const item of dated) {
    if (item.at >= now - RETENTION_MS && total + item.size <= MAX_BYTES) total += item.size
    else delete next[item.key]
  }
  return next
}

function isImplementation(ticket: Ticket, config: WorkflowConfig) {
  return ['task', 'bug'].includes(ticket.type) && sessionPhase(ticket, config) === 'build'
}

export function createAssignments(files: EnvironmentFiles, data: AppData, git: Pick<GitCli, 'head'>) {
  function read(environment: AbsolutePath, path: string) {
    const stored = data.readChecked(file)
    if (!stored.ok) return null
    const found = v.safeParse(assignment, stored.value?.[keyOf(environment, path)])
    return found.success && found.output.path === path ? found.output : null
  }

  async function snapshot(base: AbsolutePath, ticket: Ticket): Promise<Assignment> {
    const startedAt = Date.now()
    const { path, hash, title, description, sections } = ticket
    const head = await git.head(base)
    const commit = 'reason' in head || head.exitCode !== 0 ? null : head.stdout.trim() || null
    return {
      format: 1,
      startedAt,
      path,
      hash,
      title,
      description,
      commit,
      sections,
      criteria: ticket.criteria.map((item) => item.label),
      plans: ticket.criteria.map((item) => item.plan ?? null),
      sources: await sourcesOf(files, base, ticket)
    }
  }

  async function capture(environment: AbsolutePath, base: AbsolutePath, ticket: Ticket, config?: WorkflowConfig) {
    try {
      if (read(environment, ticket.path)) return true
      // Ein bereits bearbeitetes Altticket erhält keinen erfundenen Umsetzungsbeginn.
      const planned = ticket.status === 'ready-for-agent' && ticket.stage === config?.mapping['ready-for-agent']
      if (
        ticket.criteria.some((item) => item.checked || item.evidence?.length) ||
        (ticket.sessions.length > 0 && ticket.stage !== '' && !planned)
      )
        return true
      const key = keyOf(environment, ticket.path)
      const original = await snapshot(base, ticket)
      const verified = await files.readText(base, ticket.path)
      if ('reason' in verified || verified.version !== ticket.hash) return false
      if (!data.readChecked(file).ok) return false
      data.update(file, (current) => {
        const entries = asObject(current)
        if (Object.hasOwn(entries, key)) return undefined
        return prunedAssignments({ ...entries, [key]: original }, key, original.startedAt)
      })
      return !!read(environment, ticket.path)
    } catch {
      return false
    }
  }

  async function resolve(state: BoardState, environment: AbsolutePath, config: WorkflowConfig, path: string) {
    const entry = ticketTarget(config.root, path)
    if (!entry) return
    const base = (await copyOfTicket(state, files, environment, entry)) ?? environment
    const read = await files.readText(base, entry)
    if ('reason' in read) return
    const ticket = readTicket(entry, read.text, read.version)
    return ticket && { ticket, base }
  }

  async function begin(
    state: BoardState,
    environment: AbsolutePath,
    config: WorkflowConfig,
    path: string,
    hash: string
  ) {
    const selected = await resolve(state, environment, config, path)
    if (!selected || selected.ticket.hash !== hash) return false
    return !isImplementation(selected.ticket, config) || capture(environment, selected.base, selected.ticket, config)
  }
  async function view(state: BoardState, environment: AbsolutePath, config: WorkflowConfig, path: string) {
    const selected = await resolve(state, environment, config, path)
    return {
      original: read(environment, path),
      current: selected ? await snapshot(selected.base, selected.ticket) : null
    }
  }
  /** Ein Studio-Tab ohne Prototyp lädt aus dem Hauptordner. Die Datei dort
   * muss eindeutig dem beim Umsetzungsbeginn gesicherten Entwurf entsprechen. */
  async function design(root: AbsolutePath, path: string) {
    const choices = read(root, path)?.sources.filter((item) => /\.html?$/i.test(item.path))
    const selected = choices?.length === 1 ? choices[0] : undefined
    if (!selected?.hash || !selected.text) return null
    const current = await source(files, root, selected.path)
    if (current.hash !== selected.hash || current.text !== selected.text) return null
    return { path: selected.path, hash: selected.hash }
  }
  return { capture, read, begin, view, design }
}
