/**
 * Liest, schreibt und beobachtet die Dateien der Session-Vorlagen
 * (session-templates/03): `.minimap/templates/*.md` im geöffneten Ordner
 * (Herkunft `repo`) und `templates/*.md` im Benutzerdatenordner der App
 * (Herkunft `local`). Ohne Electron: Den lokalen Ordner nennt der Aufrufer.
 * Im Ordner gilt dieselbe Vorsicht wie bei Tickets: Gelesen und geschrieben
 * wird nur, was nach dem Auflösen von Verweisen im Ordner liegt.
 */
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { watch, type FSWatcher } from 'chokidar'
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
import { sha256OfText, replaceFile } from '../explorer/canvas-file'
import { resolveEntry } from '../explorer/entries'
import { writes } from '../explorer/write-guard'
import { logError } from '../logger'
import { readText } from './read'
import { checkReference, serially } from './write'

/** Wo Vorlagen liegen: im geöffneten Ordner oder in einem lokalen Ordner (dem im Benutzerdatenordner). */
export type TemplateStore =
  | { origin: 'repo'; environmentPath: string }
  | { origin: 'local'; folder: string }

/** Der Ordner der Repo-Vorlagen auf der Platte, auch wenn es ihn noch nicht gibt. */
export const repoTemplatesFolder = (environmentPath: string): string => join(environmentPath, ...REPO_TEMPLATES_PATH.split('/'))

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Der Pfad einer Datei, relativ zum Ordner (nur bei `repo`) und auf der Platte. */
function locate(store: TemplateStore, id: string): { relative?: string; full: string } {
  const file = templateFileName(id)
  return store.origin === 'repo'
    ? { relative: `${REPO_TEMPLATES_PATH}/${file}`, full: join(repoTemplatesFolder(store.environmentPath), file) }
    : { full: join(store.folder, file) }
}

/** Der Text einer Vorlagen-Datei, wenn sie lesbar ist; bei `repo` nur, wenn sie im Ordner liegt. */
async function readFileOf(store: TemplateStore, id: string): Promise<string | undefined> {
  const { relative, full } = locate(store, id)
  if (store.origin === 'local') return readText(full)
  const found = await resolveEntry(store.environmentPath, relative)
  return found?.target ? readText(found.target) : undefined
}

/** Der Ordner zum Auflisten: bei `repo` nach dem Auflösen von Verweisen, und nur, wenn er im Ordner liegt. */
async function folderOf(store: TemplateStore): Promise<string | undefined> {
  if (store.origin === 'local') return store.folder
  const found = await resolveEntry(store.environmentPath, REPO_TEMPLATES_PATH)
  return found?.target
}

/**
 * Liest alle Vorlagen eines Ordners, nach ID. Dateien, die nicht taugen
 * (ungültiger Name, keine Frontmatter, nicht lesbar), fehlen in der Liste und
 * stehen in `invalid`; die übrigen bleiben. Ohne Ordner ist beides leer.
 */
export async function readTemplates(store: TemplateStore): Promise<{ templates: SessionTemplate[]; invalid: InvalidTemplateFile[] }> {
  const folder = await folderOf(store)
  if (!folder) return { templates: [], invalid: [] }
  let names: string[]
  try {
    names = (await readdir(folder, { withFileTypes: true }))
      .filter((entry) => !entry.isDirectory() && entry.name.toLowerCase().endsWith('.md'))
      .map(({ name }) => name)
      .sort()
      .slice(0, MAX_TEMPLATES)
  } catch {
    return { templates: [], invalid: [] }
  }
  const templates: SessionTemplate[] = []
  const invalid: InvalidTemplateFile[] = []
  for (const file of names) {
    const id = templateIdOf(file)
    const text = id === undefined ? undefined : await readFileOf(store, id)
    const template = id === undefined || text === undefined ? undefined : parseTemplate(id, store.origin, text)
    if (template && text !== undefined) templates.push({ ...template, hash: sha256OfText(text) })
    else invalid.push({ origin: store.origin, file })
  }
  return { templates, invalid }
}

/** Die Vorlagen aus dem geöffneten Ordner und aus dem lokalen Ordner, noch nicht zusammengeführt. */
export async function readTemplateLists(environmentPath: string, localFolder: string): Promise<TemplateLists> {
  const [repo, local] = await Promise.all([
    readTemplates({ origin: 'repo', environmentPath }),
    readTemplates({ origin: 'local', folder: localFolder })
  ])
  return { repo: repo.templates, local: local.templates, invalid: [...repo.invalid, ...local.invalid] }
}

/** Ob der Ort einer Datei taugt: gültige ID und, im Repository, kein Verweis nach draußen. */
async function allowed(store: TemplateStore, id: string): Promise<boolean> {
  if (!isTemplateId(id)) return false
  const { relative } = locate(store, id)
  // Auch `.minimap` und `templates` dürfen nicht über einen Verweis nach draußen führen.
  return store.origin === 'local' || (await checkReference(store.environmentPath, relative!)) !== undefined
}

/** Gibt es dort etwas, und ist es eine normale Datei (kein Verweis, kein Ordner)? */
async function existing(path: string): Promise<'none' | 'file' | 'other'> {
  try {
    return (await lstat(path)).isFile() ? 'file' : 'other'
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'none' : 'other'
  }
}

/**
 * Schreibt eine Vorlage nach `<id>.md`. `expected`: `null` legt die Datei an
 * und überschreibt nie eine vorhandene; ein Kennzeichen schreibt nur, wenn die
 * Datei noch diesen Stand hat; ohne wird ersetzt, was dort steht. Geschrieben
 * wird erst in eine Temp-Datei im selben Ordner, die dann die Datei ersetzt.
 */
export async function writeTemplate(
  store: TemplateStore,
  id: string,
  content: TemplateContent,
  expected?: string | null
): Promise<TemplateWriteResult> {
  if (!(await allowed(store, id))) return { kind: 'refused' }
  const { full } = locate(store, id)
  const text = serializeTemplate(content)
  const saved = (): TemplateWriteResult => ({ kind: 'saved', template: { ...parseTemplate(id, store.origin, text)!, hash: sha256OfText(text) } })
  return serially(full, async (): Promise<TemplateWriteResult> => {
    writes.begin()
    try {
      await mkdir(dirname(full), { recursive: true })
      const found = await existing(full)
      if (found === 'other') return { kind: 'refused' }
      if (expected === null) {
        if (found === 'file') return { kind: 'exists' }
        await writeFile(full, text, { encoding: 'utf8', flag: 'wx' })
        return saved()
      }
      const current = found === 'file' ? await readFileOf(store, id) : undefined
      const unchanged = (now: string | undefined): boolean => expected === undefined || (now !== undefined && sha256OfText(now) === expected)
      if (!unchanged(current)) return { kind: 'changed' }
      if (current === text) return saved()
      const temp = join(dirname(full), `.${basename(full)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
      try {
        await writeFile(temp, text, { encoding: 'utf8', flag: 'wx' })
        // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
        if (expected !== undefined && !unchanged(await readFileOf(store, id))) {
          await rm(temp, { force: true })
          return { kind: 'changed' }
        }
        await replaceFile(temp, full)
      } catch (error) {
        await rm(temp, { force: true }).catch(() => undefined)
        throw error
      }
      return saved()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: expected === null ? 'exists' : 'changed' }
      return { kind: 'failed', message: message(error) }
    } finally {
      writes.end()
    }
  })
}

/** Löscht `<id>.md`; mit `expected` nur, wenn die Datei noch diesen Stand hat. */
export async function deleteTemplate(store: TemplateStore, id: string, expected?: string): Promise<TemplateDeleteResult> {
  if (!(await allowed(store, id))) return { kind: 'refused' }
  const { full } = locate(store, id)
  return serially(full, async (): Promise<TemplateDeleteResult> => {
    writes.begin()
    try {
      const found = await existing(full)
      if (found === 'none') return { kind: 'missing' }
      if (found === 'other') return { kind: 'refused' }
      if (expected !== undefined) {
        const current = await readFileOf(store, id)
        if (current === undefined || sha256OfText(current) !== expected) return { kind: 'changed' }
      }
      await rm(full)
      return { kind: 'deleted' }
    } catch (error) {
      return { kind: 'failed', message: message(error) }
    } finally {
      writes.end()
    }
  })
}

/**
 * Plant das Anlegen von Vorlagen als Dateien („Projekt einrichten“, Reiter
 * „Vorlagen“): je Vorlage `create`, wenn es `<id>.md` noch nicht gibt und der
 * Ort im Ordner liegt, sonst `skip`. Schreibt nichts und legt keinen Ordner an;
 * gleiche Prüfungen wie `seedBuiltinTemplates`. Der Aufrufer nennt die
 * Vorlagen, meist `builtinTemplates(language, config)`.
 */
export async function planBuiltinTemplates(store: TemplateStore, templates: readonly Pick<SessionTemplate, 'id'>[]): Promise<SeedEntry[]> {
  const plan: SeedEntry[] = []
  for (const { id } of templates) {
    if (!(await allowed(store, id))) plan.push({ id, action: 'skip', reason: 'refused' })
    else plan.push((await existing(locate(store, id).full)) === 'none' ? { id, action: 'create' } : { id, action: 'skip', reason: 'exists' })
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
export async function seedBuiltinTemplates(store: TemplateStore, templates: readonly SessionTemplate[]): Promise<SeedEntry[]> {
  const done: SeedEntry[] = []
  for (const { id, name, description, entries, defaults, target, prompt } of templates) {
    const result = await writeTemplate(store, id, { name, description, entries, defaults, target, prompt }, null)
    if (result.kind === 'saved') done.push({ id, action: 'create' })
    else if (result.kind === 'refused') done.push({ id, action: 'skip', reason: 'refused' })
    else if (result.kind === 'failed') done.push({ id, action: 'skip', reason: 'failed', message: result.message })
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
  /** Gibt es den Ordner nicht, sieht die App so oft nach, ob er entstanden ist. */
  retryMs: number
}

const DEFAULT_TIMING: WatchTiming = { collectMs: 120, retryMs: 2_000 }

const isFolder = (path: string): Promise<boolean> => stat(path).then((stats) => stats.isDirectory(), () => false)

/**
 * Beobachtet einen Vorlagen-Ordner und ruft `onChange`, wenn sich darin etwas
 * ändert, er entsteht oder verschwindet. Ein Wächter auf einem fehlenden
 * Ordner meldet später keine Dateien darin; darum sieht die App, solange er
 * fehlt, alle `retryMs` nach und hängt den Wächter erst an, wenn es ihn gibt.
 */
export function watchTemplateFolder(folder: string, onChange: () => void, timing: WatchTiming = DEFAULT_TIMING): TemplateFolderWatch {
  let watcher: FSWatcher | undefined
  let timer: NodeJS.Timeout | undefined
  let retry: NodeJS.Timeout | undefined
  let closed = false
  /** Jedes Anhängen zählt hoch; ein älteres, das noch wartet, tut danach nichts. */
  let generation = 0

  const stop = (): void => {
    clearTimeout(retry)
    const old = watcher
    watcher = undefined
    void old?.close()
  }

  async function arm(): Promise<void> {
    const mine = ++generation
    stop()
    const present = await isFolder(folder)
    if (closed || mine !== generation) return
    if (!present) {
      retry = setTimeout(() => {
        void isFolder(folder).then((now) => {
          if (closed || mine !== generation) return
          if (now) changed()
          void arm()
        })
      }, timing.retryMs)
      return
    }
    const current = watch(folder, { depth: 0, ignoreInitial: true, followSymlinks: false, atomic: false })
    watcher = current
    // Ein abgelöster Wächter meldet nichts mehr.
    const live = (): boolean => watcher === current && !closed
    current
      // Neu angehängt: Was zwischen dem Nachsehen und jetzt geschah, hat kein Wächter gesehen.
      .on('ready', () => {
        if (live() && mine > 1) changed()
      })
      .on('all', (_event, path) => {
        if (!live()) return
        // Der Ordner selbst verschwand oder entstand neu (git kann das in einem Zug): neu anhängen.
        if (resolve(path) === resolve(folder)) void arm()
        changed()
      })
      .on('error', (error) => {
        if (!live()) return
        logError(`Beobachten von ${folder}`, error)
        changed()
        // Nicht sofort: Ein Fehler, der bleibt, soll die App nicht in einer Schleife halten.
        stop()
        retry = setTimeout(() => void arm(), timing.retryMs)
      })
  }

  function changed(): void {
    if (closed) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (closed) return
      onChange()
      // Verschwunden: wieder nachsehen, bis er neu entsteht.
      void isFolder(folder).then((now) => {
        if (!now && watcher && !closed) void arm()
      })
    }, timing.collectMs)
  }

  void arm()
  return {
    close(): void {
      closed = true
      generation++
      clearTimeout(timer)
      stop()
    }
  }
}
