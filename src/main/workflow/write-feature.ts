/**
 * Schreibt neue Features des Boards: den Ordner mit `spec.md` und `issues/`
 * und das erste Ticket.
 */
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import { featureSpecMarkdown, setSpecEpic } from '../../shared/workflow/epics'
import { type CreateResult, type WorkflowConfig } from '../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName, joinPath } from '../../shared/workflow/paths'
import { fileHeadings } from '../../shared/workflow/prompt'
import { featureFolderTaken, firstTicketInput } from '../../shared/workflow/write-plan'
import type { EnvironmentFiles } from '../ports/environment-files'
import { checkRoot } from './read'
import { namesIn, queueKey, readEntry, serially } from './write-queue'
import { writeSpec } from './write-spec'
import { createTicket } from './write-ticket'

/**
 * Mit `featureSession` bekommt ein neues Feature das Ticket „Erstes Konzept“,
 * an dem die Session zum Feature hängt. Nur in einen leeren `issues/`-Ordner:
 * Beim Ergänzen eines Teilzustands entsteht kein zweites. Scheitert es, bleibt
 * das Feature trotzdem angelegt.
 */
async function firstTicket(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  feature: string,
  language: Language,
  startSession: boolean
): Promise<string | undefined> {
  const names = await namesIn(files, environmentPath, joinPath(config.root, feature, 'issues'))
  const input = firstTicketInput(feature, Array.isArray(names) ? names : undefined, startSession, language)
  if (!input) return undefined
  const result = await createTicket(files, environmentPath, config, input, language)
  return result.kind === 'created' ? result.path : undefined
}

/**
 * Legt im Basisordner einen Feature-Ordner mit `spec.md` und `issues/` an.
 * Fehlt der Basisordner, entsteht er. Ein vorhandener Ordner bleibt
 * unangetastet, außer mit `complete`: Dann ergänzt die App nur, was fehlt, und
 * überschreibt nichts (der Weg aus einem Teilzustand). `startSession` ersetzt
 * für dieses eine Feature die Einstellung `featureSession`.
 */
export async function createFeature(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  input: NewFeature,
  language: Language
): Promise<CreateResult> {
  if (!FEATURE_SLUG.test(input.slug) || !input.title.trim()) return { kind: 'invalid', reason: 'name' }
  if (isReservedName(input.slug)) return { kind: 'invalid', reason: 'reserved' }
  const folder = joinPath(config.root, input.slug)
  const created: string[] = []
  const root = await ensureRoot(files, environmentPath, config.root, created)
  if (root) return root
  const refusal = await claimFeatureFolder(files, environmentPath, config.root, input, folder, created)
  if (refusal) return refusal
  const problem = await writeFeatureFiles(files, environmentPath, folder, input, created, language)
  if (problem) return { kind: 'failed', ...problem, created }
  return {
    kind: 'created',
    path: folder,
    ticket: await firstTicket(
      files,
      environmentPath,
      config,
      input.slug,
      language,
      input.startSession ?? config.featureSession
    )
  }
}

/** Was ein neues Feature mitbringt; siehe `createFeature`. */
interface NewFeature {
  slug: string
  title: string
  description: string
  complete?: boolean | undefined
  startSession?: boolean | undefined
  /** Das Epic (workflow-board/50): kommt als `epic:` in die neue `spec.md`. */
  epic?: string | undefined
}

/**
 * Der Basisordner. Fehlt er, entsteht er, aber nur, wenn der vorhandene Teil
 * des Pfads nicht nach draußen zeigt. `undefined`, wenn es ihn danach gibt.
 */
async function ensureRoot(
  files: EnvironmentFiles,
  environmentPath: string,
  rootPath: string,
  created: string[]
): Promise<CreateResult | undefined> {
  const root = await checkRoot(files, environmentPath, rootPath)
  if (!('problem' in root)) return undefined
  if (root.problem !== 'missing') return { kind: 'invalid', reason: 'root' }
  // Nichts entsteht außerhalb: Der Port prüft, wohin der vorhandene Teil des Pfads zeigt.
  const made = await files.makeFolder(environmentPath, rootPath, { parents: true })
  if (typeof made === 'object') {
    return made.reason === 'outside'
      ? { kind: 'invalid', reason: 'root' }
      : { kind: 'failed', ...fileProblem(made.reason, rootPath), created }
  }
  created.push(rootPath)
  return 'problem' in (await checkRoot(files, environmentPath, rootPath))
    ? { kind: 'invalid', reason: 'root' }
    : undefined
}

/**
 * Legt den Feature-Ordner an. Gibt es ihn schon, nur mit `complete` und wenn
 * er in der Umgebung liegt; sonst `exists`. `undefined`, wenn es weitergeht.
 */
async function claimFeatureFolder(
  files: EnvironmentFiles,
  environmentPath: string,
  rootPath: string,
  input: NewFeature,
  folder: string,
  created: string[]
): Promise<CreateResult | undefined> {
  const names = await namesIn(files, environmentPath, rootPath)
  if (!Array.isArray(names)) return { kind: 'failed', ...fileProblem(names.reason, rootPath), created }
  if (!featureFolderTaken(names, input.slug)) {
    const made = await files.makeFolder(environmentPath, folder)
    if (made === 'exists' || (typeof made === 'object' && made.reason === 'exists'))
      return { kind: 'exists', path: folder }
    if (typeof made === 'object') return { kind: 'failed', ...fileProblem(made.reason, folder), created }
    created.push(folder)
    return undefined
  }
  if (!input.complete || typeof (await files.kind(environmentPath, folder)) === 'object')
    return { kind: 'exists', path: folder }
  return undefined
}

/** Schreibt `spec.md` und legt `issues/` an. Mit `complete` bleibt eine vorhandene `spec.md` stehen. Warum es scheiterte, wenn es scheitert. */
async function writeFeatureFiles(
  files: EnvironmentFiles,
  environmentPath: string,
  folder: string,
  input: NewFeature,
  created: string[],
  language: Language
): Promise<FileProblem | undefined> {
  const spec = joinPath(folder, 'spec.md')
  const text = featureSpecMarkdown({
    title: input.title.trim(),
    description: input.description.trim(),
    epic: input.epic,
    ticketsHeading: fileHeadings[language].tickets
  })
  const made = await files.createExclusive(environmentPath, spec, text)
  if ('version' in made) created.push(spec)
  else if (made.reason !== 'exists' || !input.complete) return fileProblem(made.reason, spec)
  else if (input.epic) {
    const problem = await setExistingSpecEpic(files, environmentPath, spec, input.epic)
    if (problem) return problem
  }
  const issues = joinPath(folder, 'issues')
  const folderMade = await files.makeFolder(environmentPath, issues)
  if (typeof folderMade === 'object') return fileProblem(folderMade.reason, issues)
  if (folderMade === 'created') created.push(issues)
  return undefined
}

/**
 * Beim Ergänzen eines Teilzustands: Das gewählte Epic kommt in die vorhandene
 * `spec.md`; nur die Zeile `epic:` ändert sich. Lesen und Schreiben liegen in
 * einem Abschnitt und das Schreiben ist an den gelesenen Stand gebunden; hat
 * sich die Datei dazwischen geändert, bleibt sie, und das Anlegen meldet es.
 */
function setExistingSpecEpic(
  files: EnvironmentFiles,
  environmentPath: string,
  spec: string,
  epic: string
): Promise<FileProblem | undefined> {
  return serially(queueKey(environmentPath, spec), async () => {
    const current = await readEntry(files, environmentPath, spec)
    if (current === undefined) return undefined
    const next = setSpecEpic(current.text, epic)
    if (next === current.text) return undefined
    const written = await writeSpec(files, environmentPath, spec, current, next)
    if (written === 'saved') return undefined
    return written === 'changed' ? fileProblem('changed', spec) : written.problem
  })
}
