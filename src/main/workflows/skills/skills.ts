/**
 * Workflows als Skill-Ordner (workflows/31, S1, S4, S5, S12, S16, ADR 0035): Zustand je Ziel, Schreiben
 * nach dem gezeigten Diff, Umbenennen und Entfernen. Minimap fasst nur Ordner mit seinem Marker für diese
 * Workflow-ID an; alles andere bleibt Byte für Byte. Geschrieben wird nur über diese Aufrufe, nie beim
 * Öffnen, beim Start oder bei einer Veröffentlichung. Die Ziele laufen einzeln, nacheinander: Scheitert
 * eines, bleibt es, wie es war, und das andere ist davon unberührt.
 */
import type { AbsolutePath } from '../../../shared/brands'
import {
  checkSkill,
  editedOnDisk,
  readSkillMarker,
  SKILL_FILE,
  type SkillStatus,
  type SkillTarget,
  type SkillTargetOutcome,
  type SkillWriteReason,
  type SkillWriteResult,
  type WorkflowSkill
} from '../../../shared/workflows/skill'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { folderEntry, readSkillFolder, type DiskRead } from './read'
import { removableFolders, removeTokenOf, targetStatus, targetViews, type SkillRequest, type TargetView } from './view'
import { removeSkillFolder, writeSkillFolder } from './write'

type SkillFiles = Pick<
  EnvironmentFiles,
  'kind' | 'list' | 'readText' | 'update' | 'createExclusive' | 'makeFolder' | 'remove' | 'removeEmptyFolder' | 'hash'
>

interface SkillSources {
  files: SkillFiles
  /** Die veröffentlichte Fassung (wie gespeichert) oder `undefined`, wenn es sie nicht gibt. */
  published: (id: string, version: string) => Promise<unknown>
}

/** Ein Ziel mit dem Stand, den der Dialog zeigte. */
interface TargetToken {
  target: SkillTarget
  token: string
}

interface SkillCommand extends SkillRequest {
  targets: readonly TargetToken[]
  /** Der Nutzer hat bestätigt, einen *abweichenden* Ordner zu ersetzen. */
  replace: boolean
}

interface SkillRemoval {
  id: string
  targets: readonly (TargetToken & { folder: string })[]
  replace: boolean
}

const notPublished = { reason: 'not-published' } as const

function writeRefusal(view: TargetView, replace: boolean): SkillWriteReason | 'none' | undefined {
  const { status } = view
  if (status.state === 'foreign') return 'foreign'
  if (view.unchanged) return 'none'
  if (status.state === 'modified' && !replace) return 'skill-modified'
  return view.check.writable ? undefined : 'skill-invalid'
}

function renameRefusal(view: TargetView, replace: boolean): SkillWriteReason | undefined {
  const { status } = view
  if (status.state === 'foreign') return 'foreign'
  if (status.state === 'missing') return 'not-installed'
  if (!view.renamed) return 'not-renamed'
  if (status.state === 'modified' && status.reason === 'edited' && !replace) return 'skill-modified'
  if (view.renameRead?.kind !== 'missing') return 'name-taken'
  return undefined
}

/** Darf Entfernen den gelesenen Ordner löschen? Nur mit Marker für diese ID; *abweichend* nur nach Bestätigung. */
function removeRefusal(
  read: DiskRead,
  target: SkillTarget,
  id: string,
  replace: boolean
): SkillWriteReason | undefined {
  if (read.kind === 'missing') return 'not-installed'
  if (read.kind === 'blocked') return 'foreign'
  const skillMd = read.files.find((file) => file.path === SKILL_FILE)
  if (!skillMd || readSkillMarker(skillMd.text)?.workflow !== id) return 'foreign'
  return editedOnDisk(target, read.files) && !replace ? 'skill-modified' : undefined
}

export function createWorkflowSkills({ files, published }: SkillSources, environment: AbsolutePath) {
  async function views(request: SkillRequest): Promise<TargetView[] | undefined> {
    const definition = await published(request.id, request.version)
    if (definition === undefined) return undefined
    return targetViews(files, environment, request, definition, (version) => published(request.id, version))
  }

  async function status(request: SkillRequest): Promise<SkillStatus> {
    const found = await views(request)
    if (!found?.[0]) return { ...notPublished, removable: await removableFolders(files, environment, request.id) }
    return { name: found[0].derived, targets: found.map(targetStatus) }
  }

  /**
   * Je gewähltem Ziel einmal, der Reihe nach; jedes rechnet gegen einen frischen Stand. Ist die Fassung
   * vor dem ersten Ziel nicht (mehr) veröffentlicht, `not-published` für alles; wird sie danach
   * zurückgezogen, bleibt das Teilergebnis, und jedes weitere Ziel meldet `not-published`.
   */
  async function perTarget(
    command: SkillRequest & { targets: readonly TargetToken[] },
    run: (view: TargetView) => Promise<SkillWriteReason | undefined>
  ): Promise<SkillWriteResult> {
    const results: SkillTargetOutcome[] = []
    for (const { target, token } of command.targets) {
      const view = (await views(command))?.find((item) => item.target === target)
      if (!view && !results.length) return notPublished
      const reason = !view ? 'not-published' : view.token === token ? await run(view) : 'file-changed'
      results.push(reason ? { target, reason } : { target, ok: true })
    }
    return { results }
  }

  function write(command: SkillCommand): Promise<SkillWriteResult> {
    return perTarget(command, async (view) => {
      const refused = writeRefusal(view, command.replace)
      if (refused) return refused === 'none' ? undefined : refused
      const before = view.read.kind === 'folder' ? view.read.files : []
      return writeSkillFolder(files, environment, view.target, view.folder, before, view.skill.files)
    })
  }

  /**
   * Der Skill unter dem neuen Namen, dann der alte Ordner weg. Scheitert das Löschen des alten, bleibt der
   * neue: Er ist vollständig, ein halb gelöschter alter ließe sich nicht wiederherstellen. Der Rest des
   * alten bleibt unter seinem Namen und lässt sich einzeln entfernen (`rename-incomplete`).
   */
  async function moveFolder(view: TargetView, renamed: WorkflowSkill): Promise<SkillWriteReason | undefined> {
    const written = await writeSkillFolder(files, environment, view.target, view.derived, [], renamed.files)
    if (written) return written
    const old = folderEntry(view.target, view.folder)
    const failed = old ? await removeSkillFolder(files, environment, old) : 'write-failed'
    return failed ? 'rename-incomplete' : undefined
  }

  /** Nach einer Umbenennung des Workflows (S5), nur auf ausdrückliche Anfrage. */
  function rename(command: SkillCommand): Promise<SkillWriteResult> {
    return perTarget(command, async (view) => {
      const refused = renameRefusal(view, command.replace)
      if (refused || !view.renamed) return refused ?? 'not-renamed'
      const check = checkSkill({ files: view.renamed.files, target: view.target, folder: view.derived })
      return check.writable ? moveFolder(view, view.renamed) : 'skill-invalid'
    })
  }

  async function remove(command: SkillRemoval): Promise<SkillWriteResult> {
    const results: SkillTargetOutcome[] = []
    for (const { target, folder, token } of command.targets) {
      const read = await readSkillFolder(files, environment, target, folder)
      const path = folderEntry(target, folder)
      const reason =
        removeTokenOf(files, target, folder, read) !== token || !path
          ? 'file-changed'
          : (removeRefusal(read, target, command.id, command.replace) ??
            (await removeSkillFolder(files, environment, path)))
      results.push(reason ? { target, reason } : { target, ok: true })
    }
    return { results }
  }

  return { status, write, rename, remove }
}
