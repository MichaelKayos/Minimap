/**
 * Der Standard-Skill `minimap-tickets` in „Projekt einrichten …“ (setup-onboarding/07, ADR 0035):
 * nur mit dem Haken des Dialogs (`ticketsSkill`), sonst liest und schreibt die Einrichtung nichts
 * unter `.claude/` und `.agents/`. Geplant und geschrieben wird über die Skill-Ordner der Workflows
 * (`standardSkills`, den Zusammenbau gibt der Aufrufer mit): angelegt wird nur ein Ordner, den es
 * nicht gibt; ein vorhandener, auch ein fremder gleichen Namens, bleibt Byte für Byte.
 */
import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import type { Language } from '../../shared/i18n'
import type { SetupAction, SetupPlanItem, SetupRecord, SetupResult } from '../../shared/setup/model'
import {
  TICKETS_SKILL_ID,
  TICKETS_SKILL_NAME,
  TICKETS_SKILL_VERSION,
  ticketsSkill
} from '../../shared/setup/tickets-skill'
import type { SkillFile, SkillInstallState, SkillWriteReason } from '../../shared/workflows/skill'

interface StandardSkill {
  id: string
  version: string
  name: string
  files: readonly SkillFile[]
}

/** Die Skill-Ordner der Workflows für einen Standard-Skill (`standardSkillFolders` aus `src/main/workflows`). */
interface StandardSkillFolders {
  plan(environment: AbsolutePath, skill: StandardSkill): Promise<Array<{ path: string; status: SkillInstallState }>>
  write(
    environment: AbsolutePath,
    skill: StandardSkill
  ): Promise<Array<{ path: string; outcome: 'written' | 'skipped' | SkillWriteReason }>>
}

/** Was die Einrichtung für den Skill wissen muss. */
export interface TicketsSkillChoice {
  /** Der Haken im Dialog; nicht vorbelegt. */
  ticketsSkill?: boolean | undefined
  standardSkills?: StandardSkillFolders | undefined
  language: Language
}

/** Die Werte aus dem Plan der Einrichtung. */
interface PlanValues {
  root: string
  agentFile: SetupRecord['agentFile']
}

const skillOf = (environment: AbsolutePath, language: Language, plan: PlanValues): StandardSkill => ({
  id: TICKETS_SKILL_ID,
  version: TICKETS_SKILL_VERSION,
  name: TICKETS_SKILL_NAME,
  files: ticketsSkill(language, { project: basename(environment), tickets: plan.root, agentFile: plan.agentFile })
})

/** Nur, was fehlt, wird angelegt; alles andere, auch ein *aktueller* Ordner, bleibt (`skip`). */
const actionOf = (status: SkillInstallState): SetupAction => (status.state === 'missing' ? 'create' : 'skip')

/** Die Ordner des Skills im Plan; ohne Haken keine. */
export async function ticketsSkillItems(
  environment: AbsolutePath,
  choice: TicketsSkillChoice,
  plan: PlanValues
): Promise<SetupPlanItem[]> {
  if (!choice.ticketsSkill || !choice.standardSkills) return []
  const targets = await choice.standardSkills.plan(environment, skillOf(environment, choice.language, plan))
  return targets.map(({ path, status }) => ({ path, kind: 'skill', action: actionOf(status) }))
}

type Failed = Extract<SetupResult, { kind: 'failed' }>

/**
 * Legt den Skill an, wo er fehlt. `created`: die angelegten Ordner; `failed`: das erste Ziel, das
 * nicht ging (das Ziel ist wieder, wie es war, oder `rollback-failed` steht im Protokoll).
 */
export async function writeTicketsSkill(
  environment: AbsolutePath,
  choice: TicketsSkillChoice,
  plan: PlanValues
): Promise<{ created: string[]; failed?: Pick<Failed, 'path' | 'reason' | 'skill'> }> {
  if (!choice.ticketsSkill || !choice.standardSkills) return { created: [] }
  const outcomes = await choice.standardSkills.write(environment, skillOf(environment, choice.language, plan))
  const created = outcomes.flatMap(({ path, outcome }) => (outcome === 'written' ? [path] : []))
  const failed = outcomes.find(
    (entry): entry is { path: string; outcome: SkillWriteReason } =>
      entry.outcome !== 'written' && entry.outcome !== 'skipped'
  )
  if (!failed) return { created }
  return {
    created,
    failed:
      failed.outcome === 'file-changed'
        ? { path: failed.path, reason: 'changed' }
        : { path: failed.path, reason: 'error', skill: failed.outcome }
  }
}
