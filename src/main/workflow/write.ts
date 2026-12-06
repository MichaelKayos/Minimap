/**
 * Schreibt Änderungen des Boards in die Markdown-Dateien
 * (.scratch/ai-workflow/issues/05, 06, 07, 08). Eine Änderung gilt nur für den
 * Stand, den die Oberfläche gelesen hat: Hat sich die Datei inzwischen
 * geändert, bleibt sie, wie sie ist, und die Antwort bringt den neuen Stand.
 * Neue Dateien entstehen mit `wx`, überschreiben also nie etwas.
 */
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { canMove, closeRefusal, nextNumber } from '../../shared/workflow/board'
import {
  addCriterion,
  featureMarkdown,
  folderSlug,
  ISSUE_FILE,
  readTicket,
  removeCriterion,
  setCriterion,
  setField,
  setStatus,
  ticketLocation,
  ticketMarkdown
} from '../../shared/workflow/markdown'
import type { CreateResult, Ticket, TicketChange, TicketWriteResult, WorkflowConfig } from '../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName, joinPath, relativePath } from '../../shared/workflow/paths'
import { fileHeadings } from '../../shared/workflow/prompt'
import { hashOf } from '../explorer/canvas-file'
import { resolveEntry } from '../explorer/entries'
import { writes } from '../explorer/write-guard'
import { isInside } from '../folders'
import { readText, readWorkflow, resolveRoot } from './read'

/** So viele Dateireferenzen trägt ein Ticket höchstens. */
export const MAX_REFERENCES = 200
/** So oft sucht die App eine freie Nummer, wenn gleichzeitig jemand anlegt. */
const CREATE_TRIES = 20

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Unter Windows scheitert das Ersetzen, solange ein anderes Programm die Datei hält. */
async function replaceFile(temp: string, target: string): Promise<void> {
  try {
    await rename(temp, target)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'EPERM' && code !== 'EBUSY') throw error
    await new Promise((done) => setTimeout(done, 50))
    await rename(temp, target)
  }
}

/** Ein Ticket im Basisordner, als aufgelöstes Ziel in der Umgebung. */
async function ticketTarget(environmentPath: string, config: WorkflowConfig, path: string): Promise<string | undefined> {
  const relative = relativePath(path)
  if (!relative || !relative.startsWith(`${config.root}/`) || !ticketLocation(relative)) return undefined
  if (relative.split('/').length !== config.root.split('/').length + 3) return undefined
  return (await resolveEntry(environmentPath, relative))?.target
}

/**
 * Prüft eine Referenz: ein relativer Pfad, der auch nach dem Auflösen von
 * Verweisen in der Umgebung liegt. Fehlen darf die Datei.
 */
export async function checkReference(environmentPath: string, path: string): Promise<string | undefined> {
  const relative = relativePath(path)
  if (!relative) return undefined
  const parts = relative.split('/')
  const environmentReal = await realpath(environmentPath).catch(() => environmentPath)
  // Der tiefste vorhandene Teil des Pfads muss nach dem Auflösen drinnen liegen.
  for (let depth = parts.length; depth >= 0; depth--) {
    const real = await realpath(join(environmentPath, ...parts.slice(0, depth))).catch(() => undefined)
    if (real !== undefined) return isInside(environmentReal, real) ? relative : undefined
    // Ein Verweis ohne Ziel: Die Datei fehlt nur, wenn er auf etwas Fehlendes zeigt.
    if (depth === parts.length && (await lstat(join(environmentPath, ...parts)).then(() => true, () => false))) {
      return undefined
    }
  }
  return undefined
}

type Applied = { text: string } | { refused: Extract<TicketWriteResult, { kind: 'refused' }>['reason'] }

async function applyChange(
  environmentPath: string,
  config: WorkflowConfig,
  ticket: Ticket,
  text: string,
  change: TicketChange,
  language: Language
): Promise<Applied> {
  switch (change.kind) {
    case 'stage':
      if (!canMove(ticket, change.stage, config)) return { refused: 'column' }
      return { text: setField(text, 'stage', change.stage) }
    case 'criterion':
      if (change.index >= ticket.criteria.length) return { text }
      return { text: setCriterion(text, change.index, change.checked) }
    case 'addCriterion':
      return { text: addCriterion(text, change.label, fileHeadings[language].criteria) }
    case 'removeCriterion':
      if (change.index >= ticket.criteria.length) return { text }
      return { text: removeCriterion(text, change.index) }
    case 'resolve': {
      const { tickets } = await readWorkflow(environmentPath, config.root)
      const refusal = closeRefusal(ticket, tickets.map((one) => (one.path === ticket.path ? ticket : one)))
      if (refusal) return { refused: refusal }
      return { text: setStatus(text, 'resolved') }
    }
    case 'references': {
      const checked = await Promise.all(change.references.map((path) => checkReference(environmentPath, path)))
      if (checked.some((path) => path === undefined)) return { refused: 'outside' }
      return { text: setField(text, 'references', [...new Set(checked as string[])].slice(0, MAX_REFERENCES)) }
    }
    case 'linkSession': {
      const sessions = [...new Set([...ticket.sessions, change.sessionId])]
      let next = setField(text, 'sessions', sessions)
      if (change.stage && change.stage !== ticket.stage && canMove(ticket, change.stage, config)) {
        next = setField(next, 'stage', change.stage)
      }
      return { text: next }
    }
  }
}

/**
 * Wendet `change` auf das Ticket an, wenn die Datei noch den Stand `hash` hat.
 * Geschrieben wird in eine Temp-Datei daneben, die dann die alte ersetzt.
 */
export async function updateTicket(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  hash: string,
  change: TicketChange,
  language: Language
): Promise<TicketWriteResult> {
  const target = await ticketTarget(environmentPath, config, path)
  if (!target) return { kind: 'refused', reason: 'outside' }
  const text = await readText(target)
  if (text === undefined) return { kind: 'changed' }
  const ticket = readTicket(path, text, hashOf(text))
  if (!ticket) return { kind: 'refused', reason: 'outside' }
  if (ticket.hash !== hash) return { kind: 'changed', ticket }

  const applied = await applyChange(environmentPath, config, ticket, text, change, language)
  if ('refused' in applied) return { kind: 'refused', reason: applied.refused }
  if (applied.text === text) return { kind: 'saved', ticket }

  const temp = join(dirname(target), `.${basename(target)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
  writes.begin()
  try {
    await writeFile(temp, applied.text, { encoding: 'utf8', flag: 'wx' })
    // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
    const current = await readText(target)
    if (current === undefined || hashOf(current) !== hash) {
      await rm(temp, { force: true })
      const changed = current === undefined ? undefined : readTicket(path, current, hashOf(current))
      return { kind: 'changed', ticket: changed }
    }
    await replaceFile(temp, target)
    return { kind: 'saved', ticket: readTicket(path, applied.text, hashOf(applied.text))! }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    return { kind: 'failed', message: message(error) }
  } finally {
    writes.end()
  }
}

/** Der Status, mit dem ein neues Ticket im Eingang landet, und ein `stage`, falls die Zuordnung woanders hinzeigt. */
function inboxStatus(config: WorkflowConfig): { status: string; stage?: string } {
  return config.mapping['needs-triage'] === config.fallback
    ? { status: 'needs-triage' }
    : { status: 'needs-triage', stage: config.fallback }
}

/**
 * Legt ein Ticket mit der nächsten freien Nummer an. Legt jemand gleichzeitig
 * eine Datei mit demselben Namen an, nimmt die App die nächste Nummer.
 */
export async function createTicket(
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; title: string; type: string; description: string },
  language: Language
): Promise<CreateResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/') || !input.title.trim()) {
    return { kind: 'invalid', reason: 'name' }
  }
  const root = await resolveRoot(environmentPath, config.root)
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }
  const featureFolder = await resolveEntry(environmentPath, joinPath(config.root, input.feature))
  if (!featureFolder?.target) return { kind: 'invalid', reason: 'root' }
  const issues = join(featureFolder.target, 'issues')
  const created: string[] = []
  try {
    await mkdir(issues)
    created.push(joinPath(config.root, input.feature, 'issues'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return { kind: 'failed', message: message(error), created }
  }
  const slug = folderSlug(input.title) || 'ticket'
  const { status, stage } = inboxStatus(config)
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    let names: string[]
    try {
      names = await readdir(issues)
    } catch (error) {
      return { kind: 'failed', message: message(error), created }
    }
    const number = nextNumber(names.map((name) => ISSUE_FILE.exec(name)?.[1] ?? '0'))
    const name = `${number}-${slug}.md`
    let text = ticketMarkdown({
      number, title: input.title, type: input.type, description: input.description, status,
      criteriaHeading: fileHeadings[language].criteria
    })
    if (stage) text = setField(text, 'stage', stage)
    writes.begin()
    try {
      await writeFile(join(issues, name), text, { encoding: 'utf8', flag: 'wx' })
      return { kind: 'created', path: joinPath(config.root, input.feature, 'issues', name) }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return { kind: 'failed', message: message(error), created }
    } finally {
      writes.end()
    }
  }
  return { kind: 'failed', message: 'EEXIST', created }
}

/**
 * Legt im Basisordner einen Feature-Ordner mit `spec.md` und `issues/` an.
 * Fehlt der Basisordner, entsteht er. Ein vorhandener Ordner bleibt
 * unangetastet, außer mit `complete`: Dann ergänzt die App nur, was fehlt, und
 * überschreibt nichts (der Weg aus einem Teilzustand).
 */
export async function createFeature(
  environmentPath: string,
  config: WorkflowConfig,
  input: { slug: string; title: string; description: string; complete?: boolean | undefined },
  language: Language
): Promise<CreateResult> {
  if (!FEATURE_SLUG.test(input.slug) || !input.title.trim()) return { kind: 'invalid', reason: 'name' }
  if (isReservedName(input.slug)) return { kind: 'invalid', reason: 'reserved' }
  const folder = joinPath(config.root, input.slug)
  const created: string[] = []

  let root = await resolveRoot(environmentPath, config.root)
  if ('problem' in root && root.problem === 'missing') {
    const full = join(environmentPath, ...config.root.split('/'))
    try {
      await mkdir(full, { recursive: true })
      created.push(config.root)
    } catch (error) {
      return { kind: 'failed', message: message(error), created }
    }
    root = await resolveRoot(environmentPath, config.root)
  }
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }

  const target = join(root.path, input.slug)
  try {
    // Auch unter macOS und Windows, die Groß- und Kleinschreibung nicht trennen.
    const taken = (await readdir(root.path)).some((name) => name.toLowerCase() === input.slug)
    if (taken && !input.complete) return { kind: 'exists', path: folder }
    if (!taken) {
      await mkdir(target)
      created.push(folder)
    } else if (!(await resolveEntry(environmentPath, folder))?.target) {
      return { kind: 'exists', path: folder }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'exists', path: folder }
    return { kind: 'failed', message: message(error), created }
  }

  writes.begin()
  try {
    const spec = featureMarkdown(input.title.trim(), input.description.trim(), fileHeadings[language].tickets)
    try {
      await writeFile(join(target, 'spec.md'), spec, { encoding: 'utf8', flag: 'wx' })
      created.push(joinPath(folder, 'spec.md'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !input.complete) throw error
    }
    try {
      await mkdir(join(target, 'issues'))
      created.push(joinPath(folder, 'issues'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
    return { kind: 'created', path: folder }
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  } finally {
    writes.end()
  }
}
