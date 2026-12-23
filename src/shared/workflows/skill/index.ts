/**
 * Workflow-Skill aus einer veröffentlichten Fassung (workflows/29, S2–S11, ADR 0035): `SKILL.md` und
 * `references/*.md` im offenen Format Agent Skills, anbieterneutral und ohne Skripte. Rein: gleiche
 * Fassung, gleiche Bytes. Grundlage ist die Projektion `portable()`; das Layout zählt nicht.
 */
import { messagesFor } from '../../i18n'
import { isRecord } from '../../util/as-object'
import type { WorkflowDefinition } from '../model'
import { portable } from '../portable'
import { mainText } from './actions'
import { assembleSkill, type SkillFile } from './document'
import { isSkillName, skillName, slug } from './name'
import { planSkill, type SkillPlan } from './plan'
import { skillLine } from './phrases'
import { definitionSettings, taskSettings } from './read'
import { cancelSection, description, doneSection, failureSection, inputsSection, limitsSection } from './sections'
import { renderStep } from './steps'
import { code, exact, inline, quote } from './text'
import type { Render, SkillNote, SkillRefusal, SkillSource, WorkflowSkill } from './types'

export type { SkillNote, SkillSource, SkillTarget, WorkflowSkill } from './types'
export {
  checkSkill,
  MAX_SKILL_LINES,
  type SkillCheck,
  type SkillCheckInput,
  type SkillError,
  type SkillHint,
  type SkillLookup
} from './check'
export { alternateSkillName } from './name'
export {
  assembleSkill,
  normalised,
  SKILL_FILE,
  skillFingerprint,
  storedFingerprint,
  verifySkill,
  type SkillFile,
  type SkillParts
} from './document'
export {
  editedOnDisk,
  FOREIGN_REASONS,
  MODIFIED_REASONS,
  readSkillMarker,
  sameSkillFiles,
  SKILL_TARGETS,
  SKILL_WRITE_REASONS,
  skillInstallState,
  type SkillFileChange,
  type SkillInstallState,
  type SkillRemovable,
  type SkillStatus,
  type SkillTargetOutcome,
  type SkillTargetStatus,
  type SkillWriteReason,
  type SkillWriteResult
} from './install'

/** Ein Prompt oder Inhalt ab dieser Länge steht in `references/` (S9). */
export const REFERENCE_CHARS = 1500
const REFERENCE_LINES = 20
/** Wird `SKILL.md` ohne Frontmatter länger, wandern weitere Texte, die längsten zuerst (Grenze 500, S17). */
export const MAX_BODY_LINES = 450

/** Workflows mit Wirkung (Dienst, Git, HTTP, Aufruf) startet der Agent in `.claude/skills/` nicht selbst (S11). */
function hasEffect(doc: WorkflowDefinition) {
  return doc.nodes.some((node) => node.kind === 'service' || node.kind === 'call')
}

interface LongText {
  nodeId: string
  path: string
  title: string
  text: string
  kind: 'quote' | 'exact'
}

function longTexts(plan: SkillPlan): LongText[] {
  const used = new Set<string>()
  return plan.steps.flatMap(({ node, number }) => {
    const main = mainText(node, taskSettings(node))
    if (!main) return []
    const base = slug(node.name ?? '', 48) || slug(node.id, 48) || 'step-' + number
    const name = used.has(base) ? base + '-' + number : base
    used.add(name)
    return [{ nodeId: node.id, path: 'references/' + name + '.md', title: node.name || node.id, ...main }]
  })
}

const isLong = (text: string) => text.length >= REFERENCE_CHARS || text.split('\n').length > REFERENCE_LINES

function head(r: Render, source: SkillSource): string[] {
  const settings = definitionSettings(r.doc)
  const files = [...(source.standards ?? []), ...(settings.file ? [settings.file] : [])]
  if (settings.file) r.note({ kind: 'file', elementId: r.doc.id, path: settings.file })
  const about = [r.t.about(inline(r.doc.name.trim() || r.doc.id), code(r.doc.version ?? ''))]
  if (files.length) about.push(r.t.standards(r.t.and(files.map(code))))
  if (settings.skill) {
    r.note({ kind: 'skill', elementId: r.doc.id, skill: settings.skill })
    about.push(skillLine(r, settings.skill))
  }
  return [
    '# ' + inline(r.doc.name.trim() || r.doc.id),
    about.join(' '),
    ...(settings.description?.trim() ? [quote(settings.description)] : [])
  ]
}

function body(r: Render, source: SkillSource): string {
  const settings = definitionSettings(r.doc)
  for (const setting of ['model', 'effort'] as const)
    if (settings[setting] !== undefined) r.note({ kind: 'dropped', elementId: r.doc.id, setting })
  const templates = r.plan.steps.some((s) => taskSettings(s.node).prompt?.includes('{{'))
  const blocks = [
    ...head(r, source),
    inputsSection(r),
    '## ' + r.t.steps,
    templates ? r.t.stepsIntro + ' ' + r.t.templates : r.t.stepsIntro,
    ...r.plan.steps.map((step) => renderStep(r, step)),
    limitsSection(r),
    doneSection(r),
    failureSection(r),
    cancelSection(r)
  ]
  return blocks.filter((block): block is string => !!block).join('\n\n') + '\n'
}

function renderAll(source: SkillSource, doc: WorkflowDefinition, plan: SkillPlan, moved: LongText[]) {
  const notes: SkillNote[] = []
  const r: Render = {
    doc,
    t: messagesFor(source.language).workflows.skill,
    plan,
    references: new Map(moved.map((item) => [item.nodeId, item.path])),
    note: (note) => notes.push(note),
    skillOf: (workflowId) => {
      const known = source.calledSkill?.(workflowId)
      return known !== undefined && isSkillName(known)
        ? { name: known, resolved: true }
        : { name: skillName('', workflowId), resolved: false }
    }
  }
  for (const flow of plan.backFlows) notes.push({ kind: 'loop', flowId: flow.id })
  return { r, notes, body: body(r, source) }
}

function referenceFile(item: LongText): SkillFile {
  const block = item.kind === 'quote' ? quote(item.text) : exact(item.text)
  return { path: item.path, text: '# ' + inline(item.title) + '\n\n' + block + '\n' }
}

/** Erzeugt den Skill für ein Ziel. Beide Ziele ergeben dieselben Bytes bis auf `disable-model-invocation`. */
export function workflowSkill(source: SkillSource): WorkflowSkill | SkillRefusal {
  if (!isRecord(source.definition)) return { reason: 'invalid' }
  if (source.definition['version'] === undefined) return { reason: 'draft' }
  const doc = portable(source.definition)
  if (!doc?.version) return { reason: 'invalid' }
  const plan = planSkill(doc)
  const candidates = longTexts(plan)
  const moved = candidates.filter((item) => isLong(item.text))
  let result = renderAll(source, doc, plan, moved)
  const rest = candidates.filter((item) => !moved.includes(item)).sort((a, b) => b.text.length - a.text.length)
  for (const item of rest) {
    if (result.body.split('\n').length <= MAX_BODY_LINES) break
    moved.push(item)
    result = renderAll(source, doc, plan, moved)
  }
  const name = source.name !== undefined && isSkillName(source.name) ? source.name : skillName(doc.name, doc.id)
  const files = assembleSkill({
    name,
    description: description(result.r),
    metadata: { 'minimap-workflow': doc.id, 'minimap-version': doc.version },
    disableModelInvocation: source.target === 'claude' && hasEffect(doc),
    body: result.body,
    references: moved.map(referenceFile)
  })
  return { name, files, notes: result.notes }
}
