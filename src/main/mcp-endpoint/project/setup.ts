/**
 * Der Kern der Einrichtung im Projekt (mcp-server/08, ADR 0028): je Projektdatei eines Agenten der Zustand der eigenen
 * Einträge, die Diffs von „Einrichten …“ und „Entfernen …“ und das Schreiben nach Bestätigung. Das Format einer Datei
 * kommt von außen (`format.ts`); der Kern kennt keines. Geschrieben wird nur über `files.update` des Ports der
 * Umgebungsdateien (atomar, mit Temp-Datei), nur gegen den Stand des gezeigten Diffs: Ein anderer Hash heißt
 * `file-changed`, ohne zu schreiben. Ein abweichender eigener Eintrag wird nur mit `replace` ersetzt (`entry-modified`).
 * Gründe als geschlossene Menge, keine Ausnahmen. Wann geschrieben wird, entscheidet nur der Klick in der Gruppe
 * „MCP-Server“ der Einstellungen; der Kern liest beim Zustand nur.
 */
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import type {
  ProjectFileStatus,
  ProjectSetupCommand,
  ProjectSetupReason,
  ProjectSetupResult
} from '../../../shared/mcp/project-setup'
import { lineDiff } from '../../../shared/util/line-diff'
import type { EnvironmentFiles, FileReason } from '../../ports/environment-files'
import type { ProjectFileFormat, ProjectFormatContext } from './format'
import { codexTomlFormat } from './codex-toml'
import { geminiSettingsFormat } from './gemini-settings'
import { mcpJsonFormat } from './mcp-json'

/** Größer liest die Einrichtung eine Projektdatei nicht (`file-invalid`); die Dateien sind kurz. */
const MAX_PROJECT_FILE_BYTES = 256_000

/** Die Formate in der Reihenfolge der Anzeige (`PROJECT_AGENT_FILES`). */
const PROJECT_FILE_FORMATS: readonly ProjectFileFormat[] = [mcpJsonFormat, codexTomlFormat, geminiSettingsFormat]

interface ProjectSetupSources {
  files: Pick<EnvironmentFiles, 'readText' | 'update' | 'hash' | 'makeFolder' | 'removeEmptyFolder'>
  /** Der Port aus den Einstellungen, je Aufruf gefragt. */
  context: () => ProjectFormatContext
  formats?: readonly ProjectFileFormat[]
}

interface ProjectSetup {
  /** Je Datei ihr Stand in der Umgebung; liest nur. */
  status(environment: AbsolutePath): Promise<ProjectFileStatus[]>
  /** Schreibt nach Bestätigung, nur die eigenen Einträge, nur gegen den Stand des gezeigten Diffs. */
  apply(environment: AbsolutePath, command: ProjectSetupCommand): Promise<ProjectSetupResult>
}

/** Ein Grund des Ports beim Schreiben, in den Worten der Einrichtung. */
function reasonOf(reason: FileReason): ProjectSetupReason {
  if (reason === 'changed' || reason === 'exists' || reason === 'missing') return 'file-changed'
  if (reason === 'not-text' || reason === 'too-large' || reason === 'not-a-file' || reason === 'outside')
    return 'file-invalid'
  return 'write-failed'
}

/** Zustände und Diffs einer gelesenen Datei; `undefined`, wenn sie kein gültiges Dokument des Formats ist. */
function readFile(
  format: ProjectFileFormat,
  text: string | undefined,
  context: ProjectFormatContext
): Pick<Extract<ProjectFileStatus, { state: 'ready' }>, 'entries' | 'setUp' | 'remove'> | undefined {
  const entries = format.entries(text, context)
  const setUp = format.setUp(text, context)
  const removed = text === undefined ? '' : format.remove(text)
  if (!entries || setUp === undefined || removed === undefined) return undefined
  const states = Object.values(entries)
  return {
    entries,
    setUp: states.some((state) => state !== 'configured') ? lineDiff(text ?? '', setUp) : null,
    remove: text !== undefined && states.some((state) => state !== 'missing') ? lineDiff(text, removed) : null
  }
}

/** Was ein Grund des Ports nach `update` heißt; `missing`: Die Datei fehlte schon beim Diff. */
function refusedWrite(reason: FileReason, command: ProjectSetupCommand, missing: boolean): ProjectSetupResult {
  // Ohne Datei gibt es nichts zu entfernen: Wer das bei fehlender Datei bestätigt, sah sie schon fehlen. Einrichten
  // ohne geschriebene Datei ist dagegen kein Erfolg.
  if (reason === 'missing' && command.action === 'remove' && missing) return { ok: true }
  return { reason: reasonOf(reason) }
}

export function createProjectSetup({
  files,
  context,
  formats = PROJECT_FILE_FORMATS
}: ProjectSetupSources): ProjectSetup {
  /**
   * Der Stand, gegen den ein Diff gerechnet ist: Inhalt (oder keine Datei) und Port. Ein anderer Port ergäbe einen
   * anderen Eintrag (Codex schreibt ihn in die URL); so schreibt nie etwas anderes, als der Diff zeigte.
   */
  const versionOf = (text: string | undefined, now: ProjectFormatContext): string =>
    files.hash.sha256OfText(JSON.stringify([now.port, text ?? null]))

  /** Der Text der Datei; `undefined`, wenn sie fehlt, `null`, wenn sie sich nicht als Text lesen lässt. */
  async function textOf(environment: AbsolutePath, format: ProjectFileFormat): Promise<string | undefined | null> {
    const read = await files.readText(environment, format.entry, { maxBytes: MAX_PROJECT_FILE_BYTES })
    if (!('reason' in read)) return read.text
    return read.reason === 'missing' ? undefined : null
  }

  async function statusOf(environment: AbsolutePath, format: ProjectFileFormat): Promise<ProjectFileStatus> {
    const invalid = { file: format.file, state: 'invalid' } as const
    const text = await textOf(environment, format)
    if (text === null) return invalid
    const now = context()
    const read = readFile(format, text, now)
    if (!read) return invalid
    return { file: format.file, state: 'ready', exists: text !== undefined, version: versionOf(text, now), ...read }
  }

  /**
   * Eine neue Datei in `.codex/` oder `.gemini/` braucht ihren Ordner; `update` legt nur die Datei an. Erst nach der
   * Prüfung des Stands gerufen: Ein veralteter Diff legt keinen leeren Ordner an. `created`: der Ordner, den die
   * Einrichtung eben angelegt hat (mcp-server/13); ein vorhandener zählt nicht.
   */
  async function folderFor(
    environment: AbsolutePath,
    format: ProjectFileFormat,
    command: ProjectSetupCommand,
    missing: boolean
  ): Promise<{ created?: EntryPath } | { reason: ProjectSetupReason }> {
    if (!format.folder || command.action !== 'set-up' || !missing) return {}
    const made = await files.makeFolder(environment, format.folder, { parents: true })
    if (typeof made !== 'string') return { reason: reasonOf(made.reason) }
    return made === 'created' ? { created: format.folder } : {}
  }

  /** Schreibt die Datei gegen den Stand des Diffs; `missing`: Die Datei fehlte schon beim Diff. */
  async function write(
    environment: AbsolutePath,
    format: ProjectFileFormat,
    command: ProjectSetupCommand,
    now: ProjectFormatContext,
    missing: boolean
  ): Promise<ProjectSetupResult> {
    let refused: ProjectSetupReason | undefined
    const refuse = (reason: ProjectSetupReason): undefined => {
      refused = reason
      return undefined
    }
    const result = await files.update(
      environment,
      format.entry,
      (text: string | undefined) => {
        refused = undefined
        if (versionOf(text, now) !== command.version) return refuse('file-changed')
        const entries = format.entries(text, now)
        if (!entries) return refuse('file-invalid')
        if (command.action === 'remove')
          return text === undefined ? undefined : (format.remove(text) ?? refuse('file-invalid'))
        if (!command.replace && Object.values(entries).includes('modified')) return refuse('entry-modified')
        return format.setUp(text, now) ?? refuse('file-invalid')
      },
      { create: command.action === 'set-up', maxBytes: MAX_PROJECT_FILE_BYTES }
    )
    if (refused) return { reason: refused }
    return 'reason' in result ? refusedWrite(result.reason, command, missing) : { ok: true }
  }

  async function apply(environment: AbsolutePath, command: ProjectSetupCommand): Promise<ProjectSetupResult> {
    const format = formats.find(({ file }) => file === command.file)
    if (!format) return { reason: 'file-invalid' }
    const now = context()
    const before = await textOf(environment, format)
    if (before === null) return { reason: 'file-invalid' }
    if (versionOf(before, now) !== command.version) return { reason: 'file-changed' }
    const folder = await folderFor(environment, format, command, before === undefined)
    if ('reason' in folder) return folder
    const written = await write(environment, format, command, now, before === undefined)
    // Scheitert das Schreiben, bleibt kein leerer Ordner der Einrichtung zurück. Nur leer und nie rekursiv; scheitert
    // auch das, zählt der erste Grund.
    if ('reason' in written && folder.created) await files.removeEmptyFolder(environment, folder.created)
    return written
  }

  return {
    status: (environment) => Promise.all(formats.map((format) => statusOf(environment, format))),
    apply
  }
}
