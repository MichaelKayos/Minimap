import type { Language, Messages } from '../../i18n'
import type { WorkflowDefinition } from '../model'
import type { SkillFile } from './document'
import type { SkillPlan } from './plan'

/** Wohin eine Kopie geht: `.claude/skills/` oder `.agents/skills/` (S12). */
export type SkillTarget = 'claude' | 'agents'

export interface SkillSource {
  /** Die veröffentlichte Fassung, wie gespeichert; geprüft wird hier. */
  definition: unknown
  language: Language
  target: SkillTarget
  /** Der gemerkte Name für diese Workflow-ID (S5); gilt, wenn er dem Standard folgt. */
  name?: string
  /** Name des Skills eines aufgerufenen Workflows nach seiner ID, wenn bekannt. */
  calledSkill?: (workflowId: string) => string | undefined
  /** Standards des Projekts, auf die der Skill verweist (S8), etwa `AGENTS.md`; der Aufrufer weiß, welche es gibt. */
  standards?: readonly string[]
}

/** Was beim Erzeugen auffällt, ohne es zu sperren; die Prüfung vor dem Schreiben (30) macht Hinweise daraus. */
export type SkillNote =
  | { kind: 'dropped'; elementId: string; setting: 'model' | 'effort' }
  | { kind: 'loop'; flowId: string }
  | { kind: 'call'; elementId: string; workflowId: string; skill: string; resolved: boolean }
  | { kind: 'skill'; elementId: string; skill: string }
  | { kind: 'file'; elementId: string; path: string }
  /** Ein Befehl mit Platzhalter in spitzen Klammern (S23), den der Nutzer vor dem Veröffentlichen ersetzen sollte. */
  | { kind: 'placeholder'; elementId: string; command: string }

export interface WorkflowSkill {
  name: string
  files: SkillFile[]
  notes: SkillNote[]
}

/** `draft`: keine veröffentlichte Fassung (S3). `invalid`: die Projektion `portable()` lehnt sie ab. */
export type SkillRefusal = { reason: 'draft' | 'invalid' }

/** Was jeder Baustein beim Schreiben braucht. */
export interface Render {
  doc: WorkflowDefinition
  t: Messages['workflows']['skill']
  plan: SkillPlan
  /** Knoten, deren langer Text in eine Referenzdatei wandert, mit ihrem Pfad. */
  references: ReadonlyMap<string, string>
  skillOf: (workflowId: string) => { name: string; resolved: boolean }
  note: (note: SkillNote) => void
}

/** Der Pfad, unter dem ein Skill für alle Agenten liegt; gleich in beiden Kopien (S12). */
export const skillPath = (name: string) => '.agents/skills/' + name + '/SKILL.md'
