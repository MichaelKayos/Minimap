/**
 * Ein Standard-Skill, den Minimap selbst mitbringt (`minimap-tickets`, setup-onboarding/07): fester
 * Name, feste Dateien, der Marker mit einer eigenen ID. Dieselben Regeln wie für Workflow-Skills
 * (workflows/31, ADR 0035): Zustand aus `skillInstallState`, Prüfung mit `checkSkill`, Lesen ohne
 * Verweise und Schreiben Datei für Datei mit Rücknahme. Angelegt wird nur ein Ordner, den es noch
 * nicht gibt; alles andere (fremd, abweichend, veraltet, aktuell) bleibt Byte für Byte.
 */
import type { AbsolutePath } from '../../../shared/brands'
import {
  checkSkill,
  SKILL_TARGETS,
  skillInstallState,
  type SkillFile,
  type SkillInstallState,
  type SkillTarget,
  type SkillWriteReason
} from '../../../shared/workflows/skill'
import { createSerially, type Serially } from '../../../shared/util/serially'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { folderEntry, readSkillFolder } from './read'
import { writeSkillFolder } from './write'

type StandardFiles = Pick<
  EnvironmentFiles,
  'kind' | 'list' | 'readText' | 'update' | 'createExclusive' | 'makeFolder' | 'remove' | 'removeEmptyFolder'
>

interface StandardSkill {
  /** Die ID im Marker `minimap-workflow`. */
  id: string
  /** Die Fassung im Marker `minimap-version`. */
  version: string
  name: string
  files: readonly SkillFile[]
}

/** Ein Ziel: der Ordner relativ zum Projekt (ohne `/` am Ende) und sein Zustand. */
interface StandardTarget {
  target: SkillTarget
  path: string
  status: SkillInstallState
}

/** `written`: angelegt; `skipped`: lag schon da und bleibt; sonst der Grund, warum es nicht ging. */
type StandardOutcome = { target: SkillTarget; path: string; outcome: 'written' | 'skipped' | SkillWriteReason }

/**
 * `serially` ist die Warteschlange der Schreibvorgänge je Projekt, die auch die Bibliothek nimmt
 * (`routeWorkflows`): Zwei Schreibvorgänge in einen Skill-Ordner laufen nie verschränkt.
 */
export function standardSkillFolders(files: StandardFiles, serially: Serially = createSerially()) {
  async function stateOf(environment: AbsolutePath, skill: StandardSkill, target: SkillTarget) {
    const read = await readSkillFolder(files, environment, target, skill.name)
    const status = skillInstallState({
      workflowId: skill.id,
      version: skill.version,
      target,
      folder: skill.name,
      derived: skill.name,
      read,
      expected: skill.files
    })
    return { target, path: folderEntry(target, skill.name) ?? '', status }
  }

  /** Der Zustand je Ziel, in der Reihenfolge der Anzeige; liest nur. */
  async function plan(environment: AbsolutePath, skill: StandardSkill): Promise<StandardTarget[]> {
    const targets: StandardTarget[] = []
    for (const target of SKILL_TARGETS) targets.push(await stateOf(environment, skill, target))
    return targets
  }

  /** Legt den Skill in jedem Ziel an, in dem es ihn nicht gibt; die Ziele einzeln, der Reihe nach, in der Warteschlange. */
  function write(environment: AbsolutePath, skill: StandardSkill): Promise<StandardOutcome[]> {
    return serially(environment, async () => {
      const outcomes: StandardOutcome[] = []
      for (const target of SKILL_TARGETS) {
        const { path, status } = await stateOf(environment, skill, target)
        outcomes.push({ target, path, outcome: await writeMissing(environment, skill, target, status) })
      }
      return outcomes
    })
  }

  async function writeMissing(
    environment: AbsolutePath,
    skill: StandardSkill,
    target: SkillTarget,
    status: SkillInstallState
  ): Promise<StandardOutcome['outcome']> {
    if (status.state !== 'missing') return 'skipped'
    if (!checkSkill({ files: skill.files, target, folder: skill.name }).writable) return 'skill-invalid'
    return (await writeSkillFolder(files, environment, target, skill.name, [], skill.files)) ?? 'written'
  }

  return { plan, write }
}
