/**
 * Was ein Ziel zeigt (workflows/31, S4, S5): der gemerkte Name, was auf der Platte liegt, was Minimap
 * schreiben würde, der Zustand, die Prüfung und der Stand, gegen den Schreiben rechnet. Liest nur.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../../shared/brands'
import { LANGUAGES, type Language } from '../../../shared/i18n'
import { lineDiff } from '../../../shared/util/line-diff'
import {
  alternateSkillName,
  checkSkill,
  editedOnDisk,
  normalised,
  readSkillMarker,
  sameSkillFiles,
  SKILL_FILE,
  SKILL_TARGETS,
  skillFingerprint,
  skillInstallState,
  storedFingerprint,
  workflowSkill,
  type SkillCheck,
  type SkillFile,
  type SkillFileChange,
  type SkillInstallState,
  type SkillRemovable,
  type SkillTarget,
  type SkillTargetStatus,
  type WorkflowSkill
} from '../../../shared/workflows/skill'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { readSkillFolder, scanSkills, type DiskFile, type DiskRead, type ReadFiles } from './read'

/** Welche Fassung in welcher Sprache; die Sprache wählt der Dialog (S10). */
export interface SkillRequest {
  id: string
  version: string
  language: Language
}

export interface TargetView {
  target: SkillTarget
  folder: string
  derived: string
  read: DiskRead
  /** Was unter dem abgeleiteten Namen liegt, wenn er vom gemerkten abweicht. */
  renameRead: DiskRead | undefined
  skill: WorkflowSkill
  renamed: WorkflowSkill | undefined
  status: SkillInstallState
  /** Die Sprache, in der der eigene Ordner geschrieben ist, wenn sie sich an den Bytes erkennen lässt (S10). */
  language: Language | null
  /** Schreiben in der gewählten Sprache änderte nichts. */
  unchanged: boolean
  /** Was Entfernen eines von Hand geänderten Ordners verwirft (`SkillTargetStatus.lost`). */
  lost: SkillFileChange[] | null
  check: SkillCheck
  token: string
  removeToken: string
}

/** Die Standards des Projekts, auf die ein Skill verweist, wenn es sie gibt (S8). */
const STANDARDS = ['AGENTS.md', 'GLOSSARY.md']

type Owners = Record<SkillTarget, Map<string, string | undefined>>

const ownedBy = (map: Map<string, string | undefined>, id: string) =>
  [...map].flatMap(([name, owner]) => (owner === id ? [name] : [])).sort()

/**
 * Der Name, den der Workflow-Name für diese ID ergibt (S5). Gehört der abgeleitete in einem Ziel schon
 * einem anderen Workflow (sein Marker), der feste Name mit der ID (`alternateSkillName`); hat die ID
 * schon einen Ordner unter einem der beiden, bleibt es bei dem, auch wenn der andere wieder geht. Ein
 * Ordner ohne Marker gleichen Namens zählt nicht: er bleibt fremd und wird nie geschrieben.
 */
function derivedName(owners: Owners, id: string, plain: string): string {
  const alternate = alternateSkillName(plain, id)
  const ownerIs = (name: string, test: (owner: string | undefined) => boolean) =>
    SKILL_TARGETS.some((target) => owners[target].has(name) && test(owners[target].get(name)))
  if (ownerIs(plain, (owner) => owner === id)) return plain
  if (ownerIs(alternate, (owner) => owner === id)) return alternate
  return ownerIs(plain, (owner) => owner !== undefined && owner !== id) ? alternate : plain
}

/** Der Name, an den die ID gebunden ist (S5): ein Ordner mit ihrem Marker, im Ziel selbst zuerst, sonst abgeleitet. */
function remembered(owners: Owners, target: SkillTarget, id: string, derived: string): string {
  const pick = (names: string[]) => (names.includes(derived) ? derived : names[0])
  const other = SKILL_TARGETS.find((item) => item !== target) ?? target
  return pick(ownedBy(owners[target], id)) ?? pick(ownedBy(owners[other], id)) ?? derived
}

const snapshot = (read: DiskRead | undefined) =>
  read?.kind === 'folder' ? read.files.map((file) => [file.path, file.text]) : (read ?? null)

/** Was Schreiben an den Dateien änderte, je Datei mit Diff; gleiche Dateien fehlen. */
function changesOf(before: readonly SkillFile[], next: readonly SkillFile[]): SkillFileChange[] {
  const changes: SkillFileChange[] = []
  for (const file of next) {
    const old = before.find((item) => item.path === file.path)
    if (old?.text === file.text) continue
    changes.push({ path: file.path, change: old ? 'changed' : 'added', diff: lineDiff(old?.text ?? '', file.text) })
  }
  for (const old of before)
    if (!next.some((file) => file.path === old.path))
      changes.push({ path: old.path, change: 'removed', diff: lineDiff(old.text, '') })
  return changes
}

const diskFiles = (read: DiskRead | undefined) => (read?.kind === 'folder' ? read.files : [])

/** Der Stand fürs Entfernen: nur der Ordner, unabhängig von der Fassung. */
export const removeTokenOf = (
  files: Pick<EnvironmentFiles, 'hash'>,
  target: SkillTarget,
  folder: string,
  read: DiskRead
) => files.hash.sha256OfText(JSON.stringify(['remove', target, folder, snapshot(read)]))

interface Context {
  files: ReadFiles & Pick<EnvironmentFiles, 'hash'>
  environment: AbsolutePath
  request: SkillRequest
  definition: unknown
  owners: Owners
  standards: string[]
  derived: string
  lookup: { fileExists: (path: string) => boolean; skillExists: (name: string) => boolean }
  /** Eine andere veröffentlichte Fassung derselben ID, um die Sprache eines veralteten Ordners zu erkennen. */
  earlier: (version: string) => Promise<unknown>
}

function generate(
  context: Context,
  target: SkillTarget,
  name: string,
  language = context.request.language,
  definition = context.definition
): WorkflowSkill | undefined {
  const skill = workflowSkill({
    definition,
    language,
    target,
    name,
    standards: context.standards,
    calledSkill: (id) => ownedBy(context.owners.agents, id)[0] ?? ownedBy(context.owners.claude, id)[0]
  })
  return 'reason' in skill ? undefined : skill
}

/** Die Sprachen, die gewählte zuerst. */
const languagesFrom = (first: Language) => [first, ...LANGUAGES.filter((language) => language !== first)]

/** Die Sprache, in der Minimap aus der Fassung `definition` genau diese Dateien schriebe; sonst `null`. */
function languageOf(context: Context, definition: unknown, target: SkillTarget, folder: string, read: DiskRead) {
  if (read.kind !== 'folder') return null
  const matches = (language: Language) => {
    const skill = generate(context, target, folder, language, definition)
    return !!skill && sameSkillFiles(read.files, skill.files)
  }
  return languagesFrom(context.request.language).find(matches) ?? null
}

/**
 * Die Sprache eines eigenen Ordners (S10): bei *aktuell* an den Bytes dieser Fassung, bei *veraltet* an
 * denen der eingerichteten. Von Hand geändert, umbenannt oder ohne die Fassung: unbekannt.
 */
async function writtenIn(
  context: Context,
  target: SkillTarget,
  folder: string,
  read: DiskRead,
  status: SkillInstallState
) {
  if (status.state === 'current') return languageOf(context, context.definition, target, folder, read)
  if (status.state !== 'outdated' || !status.installed || status.installed === context.request.version) return null
  const definition = await context.earlier(status.installed)
  return definition === undefined ? null : languageOf(context, definition, target, folder, read)
}

/**
 * Was Minimap in den Ordner schrieb, aus der eingerichteten Fassung (Marker) in der Sprache, deren
 * Fingerabdruck der getragene ist; sonst `undefined`.
 */
async function installedFiles(context: Context, target: SkillTarget, folder: string, files: readonly DiskFile[]) {
  const skillMd = files.find((file) => file.path === SKILL_FILE)?.text ?? ''
  const stored = storedFingerprint(skillMd)
  const version = readSkillMarker(skillMd)?.version
  const definition = stored && version !== undefined ? await definitionOf(context, version) : undefined
  if (definition === undefined) return undefined
  const matches = (language: Language) => generate(context, target, folder, language, definition)?.files
  return languagesFrom(context.request.language)
    .map(matches)
    .find((found) => !!found && skillFingerprint(found) === stored)
}

/** Die Fassung `version` derselben ID: die gewählte oder eine frühere. */
const definitionOf = (context: Context, version: string) =>
  version === context.request.version ? Promise.resolve(context.definition) : context.earlier(version)

/** Was Entfernen verwirft: nur bei einem von Hand geänderten Ordner, dessen Eingerichtetes sich erzeugen lässt. */
async function lostOf(context: Context, target: SkillTarget, folder: string, read: DiskRead, state: SkillInstallState) {
  if (read.kind !== 'folder' || state.state !== 'modified' || state.reason !== 'edited') return null
  const installed = await installedFiles(context, target, folder, read.files)
  const lf = (files: readonly SkillFile[]) => files.map((file) => ({ path: file.path, text: normalised(file.text) }))
  return installed ? changesOf(lf(installed), lf(read.files)) : null
}

/** Der Zustand eines Ziels, mit derselben Fassung in den anderen Sprachen (S10). */
function stateOf(context: Context, target: SkillTarget, folder: string, read: DiskRead, skill: WorkflowSkill) {
  const others = languagesFrom(context.request.language)
    .slice(1)
    .flatMap((language) => {
      const files = generate(context, target, folder, language)?.files
      return files ? [files] : []
    })
  return skillInstallState({
    workflowId: context.request.id,
    version: context.request.version,
    target,
    folder,
    derived: context.derived,
    read,
    expected: skill.files,
    others
  })
}

async function targetView(context: Context, target: SkillTarget): Promise<TargetView | undefined> {
  const { files, environment, request, derived } = context
  const folder = remembered(context.owners, target, request.id, derived)
  const skill = generate(context, target, folder)
  const renamed = folder === derived ? undefined : generate(context, target, derived)
  if (!skill || (folder !== derived && !renamed)) return undefined
  const read = await readSkillFolder(files, environment, target, folder)
  const renameRead = renamed ? await readSkillFolder(files, environment, target, derived) : undefined
  const status = stateOf(context, target, folder, read, skill)
  const language = await writtenIn(context, target, folder, read, status)
  const unchanged = status.state === 'current' && language === request.language
  const lost = await lostOf(context, target, folder, read, status)
  const check = checkSkill({ files: skill.files, target, folder, notes: skill.notes, lookup: context.lookup })
  const token = files.hash.sha256OfText(
    JSON.stringify([
      'write',
      target,
      folder,
      snapshot(read),
      derived,
      snapshot(renameRead),
      skill.files,
      renamed?.files ?? null
    ])
  )
  const removeToken = removeTokenOf(files, target, folder, read)
  const view = { target, folder, derived, read, renameRead, skill, renamed, status, language, unchanged, lost }
  return { ...view, check, token, removeToken }
}

async function existingFiles(files: ReadFiles, environment: AbsolutePath, paths: readonly string[]) {
  const found = new Set<string>()
  for (const path of new Set(paths)) {
    const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
    if (entry && (await files.kind(environment, entry, { follow: false })) === 'file') found.add(path)
  }
  return found
}

/** Je Ziel, was es zeigt; `undefined`, wenn aus der Definition kein Skill entsteht. */
export async function targetViews(
  files: ReadFiles & Pick<EnvironmentFiles, 'hash'>,
  environment: AbsolutePath,
  request: SkillRequest,
  definition: unknown,
  earlier: (version: string) => Promise<unknown>
): Promise<TargetView[] | undefined> {
  const owners: Owners = {
    claude: await scanSkills(files, environment, 'claude'),
    agents: await scanSkills(files, environment, 'agents')
  }
  const standards = [...(await existingFiles(files, environment, STANDARDS))]
  const base = workflowSkill({ definition, language: request.language, target: 'agents', standards })
  if ('reason' in base) return undefined
  const notePaths = base.notes.flatMap((note) => (note.kind === 'file' ? [note.path] : []))
  const present = await existingFiles(files, environment, notePaths)
  const lookup = {
    fileExists: (path: string) => present.has(path),
    skillExists: (name: string) => SKILL_TARGETS.some((target) => owners[target].has(name))
  }
  const derived = derivedName(owners, request.id, base.name)
  const context: Context = { files, environment, request, definition, owners, standards, derived, lookup, earlier }
  const views: TargetView[] = []
  for (const target of SKILL_TARGETS) {
    const view = await targetView(context, target)
    if (!view) return undefined
    views.push(view)
  }
  return views
}

/** Ohne gültige Fassung: von Hand geändert (Entfernen nur mit Bestätigung) oder die eingerichtete Fassung. */
function removableState(target: SkillTarget, files: readonly DiskFile[]): SkillInstallState {
  if (editedOnDisk(target, files)) return { state: 'modified', reason: 'edited' }
  const skillMd = files.find((file) => file.path === SKILL_FILE)
  return { state: 'outdated', installed: (skillMd && readSkillMarker(skillMd.text)?.version) ?? '' }
}

/** Die eigenen Ordner einer Workflow-ID je Ziel, für das Entfernen ohne gültige Fassung. */
export async function removableFolders(
  files: ReadFiles & Pick<EnvironmentFiles, 'hash'>,
  environment: AbsolutePath,
  id: string
): Promise<SkillRemovable[]> {
  const removable: SkillRemovable[] = []
  for (const target of SKILL_TARGETS) {
    for (const folder of ownedBy(await scanSkills(files, environment, target), id)) {
      const read = await readSkillFolder(files, environment, target, folder)
      const removes = diskFiles(read).map((file) => file.path)
      const removeToken = removeTokenOf(files, target, folder, read)
      removable.push({ target, folder, status: removableState(target, diskFiles(read)), removeToken, removes })
    }
  }
  return removable
}

/** Der Stand eines Ziels für den Dialog. */
export function targetStatus(view: TargetView): SkillTargetStatus {
  const owned = view.status.state !== 'foreign'
  return {
    target: view.target,
    folder: view.folder,
    status: view.status,
    token: view.token,
    removeToken: view.removeToken,
    changes: owned && !view.unchanged ? changesOf(diskFiles(view.read), view.skill.files) : [],
    removes: owned ? diskFiles(view.read).map((file) => file.path) : [],
    rename:
      owned && view.renamed && view.status.state !== 'missing'
        ? { folder: view.derived, changes: changesOf(diskFiles(view.read), view.renamed.files) }
        : null,
    errors: view.check.errors,
    hints: view.check.hints,
    language: view.language,
    unchanged: view.unchanged,
    lost: view.lost
  }
}
