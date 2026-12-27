/**
 * Liest, schreibt und beobachtet die Dateien der Session-Vorlagen
 * (session-templates/03): `.minimap/templates/*.md` im geöffneten Ordner
 * (Herkunft `repo`) und `templates/*.md` im Benutzerdatenordner der App
 * (Herkunft `local`). Ohne Electron: Den lokalen Ordner nennt der Aufrufer.
 * Im Ordner gilt dieselbe Vorsicht wie bei Tickets: Gelesen und geschrieben
 * wird nur, was nach dem Auflösen von Verweisen im Ordner liegt.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { fileProblem } from '../../shared/file-problem'
import { join } from 'node:path'
import type { FileWatcher } from '../ports/file-watcher'
import { collect } from '../../shared/util/collect'
import {
  isTemplateId,
  MAX_TEMPLATES,
  parseTemplate,
  REPO_TEMPLATES_PATH,
  serializeTemplate,
  templateFileName,
  templateIdOf,
  type InvalidTemplateFile,
  type SeedEntry,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateLists,
  type TemplateWriteResult
} from '../../shared/workflow/templates'
import type { EnvironmentFiles, TextVersion, UpdateOptions } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import { checkReference, writeOutcome, type WriteOutcome } from './entries'

/** Wo Vorlagen liegen: im geöffneten Ordner oder in einem lokalen Ordner (dem im Benutzerdatenordner). */
export type TemplateStore = { origin: 'repo'; environmentPath: AbsolutePath } | LocalTemplates

/**
 * Der lokale Ordner als Wurzel und Eintrag für den Datei-Port: der Ordner
 * darüber (`root`, der Benutzerdatenordner) und der Ordner selbst darin (`entry`).
 */
export interface LocalTemplates {
  origin: 'local'
  root: AbsolutePath
  entry: EntryPath
}

/** Der Ordner der Repo-Vorlagen auf der Platte, auch wenn es ihn noch nicht gibt. */
export const repoTemplatesFolder = (environmentPath: AbsolutePath): string =>
  join(environmentPath, ...REPO_TEMPLATES_PATH.split('/'))

/**
 * Wo der Ordner liegt, als Wurzel und Eintrag für den Datei-Port: bei `repo`
 * in der Umgebung, bei `local` im Ordner darüber. So gilt auch dort: Gelesen
 * und geschrieben wird nur, was nach dem Auflösen von Verweisen darin liegt.
 */
function folderOf(store: TemplateStore): { root: AbsolutePath; entry: EntryPath } {
  return store.origin === 'repo' ? { root: store.environmentPath, entry: REPO_TEMPLATES_PATH } : store
}

/** Die Datei einer Vorlage, als Wurzel und Eintrag (`folderOf`); `undefined`, wenn `id` keinen Dateinamen ergibt. */
function locate(store: TemplateStore, id: string): { root: AbsolutePath; entry: EntryPath } | undefined {
  const { root, entry } = folderOf(store)
  const file = childEntry(entry, templateFileName(id))
  return file && { root, entry: file }
}

/** Der Text einer Vorlagen-Datei und seine Version, wenn sie lesbar ist und im Ordner liegt. */
async function readFileOf(files: EnvironmentFiles, store: TemplateStore, id: string): Promise<TextVersion | undefined> {
  const file = locate(store, id)
  if (!file) return undefined
  const read = await files.readText(file.root, file.entry)
  return 'text' in read ? read : undefined
}

/**
 * Liest alle Vorlagen eines Ordners, nach ID. Dateien, die nicht taugen
 * (ungültiger Name, keine Frontmatter, nicht lesbar), fehlen in der Liste und
 * stehen in `invalid`; die übrigen bleiben. Ohne Ordner ist beides leer.
 */
export async function readTemplates(
  files: EnvironmentFiles,
  store: TemplateStore
): Promise<{ templates: SessionTemplate[]; invalid: InvalidTemplateFile[] }> {
  const { root, entry } = folderOf(store)
  const entries = await files.list(root, entry)
  if (!Array.isArray(entries)) return { templates: [], invalid: [] }
  const names = entries
    .filter((one) => one.kind !== 'folder' && one.name.toLowerCase().endsWith('.md'))
    .map(({ name }) => name)
    .sort()
    .slice(0, MAX_TEMPLATES)
  const templates: SessionTemplate[] = []
  const invalid: InvalidTemplateFile[] = []
  for (const file of names) {
    const id = templateIdOf(file)
    const read = id === undefined ? undefined : await readFileOf(files, store, id)
    const template = id === undefined || read === undefined ? undefined : parseTemplate(id, store.origin, read.text)
    if (template && read !== undefined) templates.push({ ...template, hash: read.version })
    else invalid.push({ origin: store.origin, file })
  }
  return { templates, invalid }
}

/** Die Vorlagen aus dem geöffneten Ordner und aus dem lokalen Ordner, noch nicht zusammengeführt. */
export async function readTemplateLists(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  localStore: LocalTemplates
): Promise<TemplateLists> {
  const [repo, local] = await Promise.all([
    readTemplates(files, { origin: 'repo', environmentPath }),
    readTemplates(files, localStore)
  ])
  return { repo: repo.templates, local: local.templates, invalid: [...repo.invalid, ...local.invalid] }
}

/** Ob der Ort einer Datei taugt: gültige ID und, im Repository, kein Verweis nach draußen. */
async function allowed(files: EnvironmentFiles, store: TemplateStore, id: string): Promise<boolean> {
  const file = locate(store, id)
  if (!isTemplateId(id) || !file) return false
  // Auch `.minimap` und `templates` dürfen nicht über einen Verweis nach draußen führen.
  return store.origin === 'local' || (await checkReference(files, file.root, file.entry)) !== undefined
}

/** Gibt es dort etwas, und ist es eine normale Datei (kein Verweis, kein Ordner)? */
async function existing(files: EnvironmentFiles, store: TemplateStore, id: string): Promise<'none' | 'file' | 'other'> {
  const file = locate(store, id)
  if (!file) return 'other'
  const found = await files.kind(file.root, file.entry, { follow: false })
  if (typeof found === 'object') return found.reason === 'missing' ? 'none' : 'other'
  return found === 'file' ? 'file' : 'other'
}

/** Unter welcher Bedingung `writeTemplate` schreibt, siehe dort. */
const conditionOf = (expected: string | null | undefined): UpdateOptions =>
  expected === null
    ? { expect: 'absent' }
    : expected === undefined
      ? { create: true }
      : { expect: { version: expected } }

/**
 * Schreibt eine Vorlage nach `<id>.md`. `expected`: `null` legt die Datei an
 * und überschreibt nie eine vorhandene; ein Kennzeichen schreibt nur, wenn die
 * Datei noch diesen Stand hat; ohne wird ersetzt, was dort steht. Geschrieben
 * wird über `update` des Datei-Ports (architecture/90).
 */
export async function writeTemplate(
  files: EnvironmentFiles,
  store: TemplateStore,
  id: string,
  content: TemplateContent,
  expected?: string | null
): Promise<TemplateWriteResult> {
  const file = locate(store, id)
  if (!file || !(await allowed(files, store, id))) return { kind: 'refused' }
  const { root, entry } = file
  const text = serializeTemplate(content)
  const folder = await files.makeFolder(root, folderOf(store).entry, { parents: true })
  if (typeof folder === 'object') return templateOutcome(writeOutcome(folder, entry), id, store)
  // Erneut geprüft, nach dem Anlegen des Ordners: Inzwischen kann `.minimap`
  // oder `templates` ein Verweis nach draußen sein.
  if (!(await allowed(files, store, id))) return { kind: 'refused' }
  if ((await existing(files, store, id)) === 'other') return { kind: 'refused' }
  const result = await files.update(root, entry, () => text, conditionOf(expected))
  return templateOutcome(writeOutcome(result, entry), id, store)
}

/** Das Ergebnis im Vertrag: gespeichert mit der gelesenen Vorlage. */
function templateOutcome(outcome: WriteOutcome, id: string, store: TemplateStore): TemplateWriteResult {
  if (outcome.kind !== 'saved') return outcome
  return { kind: 'saved', template: { ...parseTemplate(id, store.origin, outcome.text)!, hash: outcome.version } }
}

/** Löscht `<id>.md`; mit `expected` nur, wenn die Datei noch diesen Stand hat. */
export async function deleteTemplate(
  files: EnvironmentFiles,
  store: TemplateStore,
  id: string,
  expected?: string
): Promise<TemplateDeleteResult> {
  const file = locate(store, id)
  if (!file || !(await allowed(files, store, id))) return { kind: 'refused' }
  const { root, entry } = file
  // Erneut, unmittelbar vor dem Löschen: Inzwischen kann ein Ordner des Pfads ein Verweis nach draußen sein.
  if (!(await allowed(files, store, id))) return { kind: 'refused' }
  const found = await existing(files, store, id)
  if (found === 'none') return { kind: 'missing' }
  if (found === 'other') return { kind: 'refused' }
  // Die Bedingung gilt beim Löschen selbst: Zwischen Lesen und Löschen kann ein anderes Programm schreiben.
  const removed = await files.remove(root, entry, expected === undefined ? {} : { expect: { version: expected } })
  if (removed === 'removed') return { kind: 'deleted' }
  if (removed.reason === 'missing') return { kind: 'missing' }
  if (removed.reason === 'changed') return { kind: 'changed' }
  return removed.reason === 'outside' ? { kind: 'refused' } : { kind: 'failed', ...fileProblem(removed.reason, entry) }
}

/**
 * Plant das Anlegen von Vorlagen als Dateien („Projekt einrichten“, Reiter
 * „Vorlagen“): je Vorlage `create`, wenn es `<id>.md` noch nicht gibt und der
 * Ort im Ordner liegt, sonst `skip`. Schreibt nichts und legt keinen Ordner an;
 * gleiche Prüfungen wie `seedBuiltinTemplates`. Der Aufrufer nennt die
 * Vorlagen, meist `builtinTemplates(language, config)`.
 */
export async function planBuiltinTemplates(
  files: EnvironmentFiles,
  store: TemplateStore,
  templates: readonly Pick<SessionTemplate, 'id'>[]
): Promise<SeedEntry[]> {
  const plan: SeedEntry[] = []
  for (const { id } of templates) {
    if (!(await allowed(files, store, id))) plan.push({ id, action: 'skip', reason: 'refused' })
    else
      plan.push(
        (await existing(files, store, id)) === 'none'
          ? { id, action: 'create' }
          : { id, action: 'skip', reason: 'exists' }
      )
  }
  return plan
}

/**
 * Legt die Vorlagen als Dateien an: nach `.minimap/templates/` (`repo`) oder in
 * den lokalen Ordner. Überschreibt nie (`writeTemplate` mit `expected: null`):
 * Was es schon gibt, bleibt, wie es ist. Schreibt nicht durch einen Verweis aus
 * dem Ordner hinaus; solche Ziele meldet es als `skip` mit `refused`. Ein
 * Fehler bei einer Vorlage hält die übrigen nicht auf. Liefert, was geschah;
 * die Form entspricht `planBuiltinTemplates`.
 */
export async function seedBuiltinTemplates(
  files: EnvironmentFiles,
  store: TemplateStore,
  templates: readonly SessionTemplate[]
): Promise<SeedEntry[]> {
  const done: SeedEntry[] = []
  for (const { id, name, description, entries, defaults, target, provider, model, prompt } of templates) {
    const result = await writeTemplate(
      files,
      store,
      id,
      { name, description, entries, defaults, target, provider, model, prompt },
      null
    )
    if (result.kind === 'saved') done.push({ id, action: 'create' })
    else if (result.kind === 'refused') done.push({ id, action: 'skip', reason: 'refused' })
    else if (result.kind === 'failed')
      done.push({ id, action: 'skip', reason: 'failed', problem: fileProblem(result.reason, result.entry) })
    else done.push({ id, action: 'skip', reason: 'exists' })
  }
  return done
}

/** Ein beobachteter Vorlagen-Ordner. */
export interface TemplateFolderWatch {
  close(): void
}

interface WatchTiming {
  /** So lange sammelt die App Änderungen, bevor sie meldet. */
  collectMs: number
}

const DEFAULT_TIMING: WatchTiming = { collectMs: 120 }

/**
 * Beobachtet einen Vorlagen-Ordner und ruft `onChange`, wenn sich darin etwas
 * ändert, er entsteht oder verschwindet. Dem Ordner selbst folgt der Wächter.
 */
export function watchTemplateFolder(
  folder: string,
  onChange: () => void,
  log: Pick<Logger, 'error'>,
  watcher: FileWatcher,
  timing: WatchTiming = DEFAULT_TIMING
): TemplateFolderWatch {
  let closed = false
  const changes = collect(
    timing.collectMs,
    () => {
      if (!closed) onChange()
    },
    { restart: true }
  )
  const watching = watcher.watch(folder, { depth: 0 }, (event) => {
    if (closed) return
    switch (event.kind) {
      case 'ready':
        break
      case 'error':
        log.error(`Beobachten von ${folder}`, event.message)
        changes.touch()
        break
      // Neu, geändert, gelöscht; oder der Ordner selbst entstand, verschwand oder ist ein anderer.
      case 'touched':
      case 'rescan':
        changes.touch()
        break
    }
  })
  return {
    close(): void {
      closed = true
      changes.cancel()
      watching.close()
    }
  }
}
