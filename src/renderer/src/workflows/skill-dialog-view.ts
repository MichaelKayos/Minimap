/**
 * Was der Dialog „Als Skill speichern …“ zeigt (workflows/32, S12, S16, S17): Hinweise mit den Namen der Elemente
 * statt ihrer IDs, einmal über den Zielen, was alle teilen, je Ziel nur, was abweicht, das Wort der Agenten je Ordner
 * und ein Diff je Inhalt statt je Ziel. Rein.
 */
import type { Messages } from '../../../shared/i18n'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { SkillFileChange, SkillHint, SkillTarget, SkillTargetStatus } from '../../../shared/workflows/skill'
import { errorText, preselect, renamesFolder, skillFolderPath, targetLocked, type SkillMode } from './skill-dialog'

type Labels = Messages['workflows']['skillDialog']
type Setting = Extract<SkillHint, { reason: 'setting-dropped' }>['setting']

/** Der Name eines Elements zu seiner ID; ohne Namen die ID. */
type ElementName = (id: string) => string

const named = (name: string | undefined) => name?.trim() || undefined

/**
 * Knoten heißen wie im Editor. Ein Fluss heißt „Quelle → Ziel“, wenn beide Knoten einen Namen haben, sonst nach
 * seiner Bedingung oder seinem Namen; ohne alles bleibt die ID.
 */
export function elementNames(definition: WorkflowDefinition | undefined): ElementName {
  const nodes = new Map(definition?.nodes.map((node) => [node.id, named(node.name)]))
  const flows = new Map(definition?.flows.map((flow) => [flow.id, flow]))
  return (id) => {
    const node = nodes.get(id)
    if (node) return node
    const flow = flows.get(id)
    if (!flow) return id
    const source = nodes.get(flow.sourceId)
    const target = nodes.get(flow.targetId)
    if (source && target) return source + ' → ' + target
    return named(flow.condition) ?? named(flow.name) ?? id
  }
}

const SETTINGS: readonly Setting[] = ['model', 'effort']

type HintLine = { hint: Exclude<SkillHint, { reason: 'setting-dropped' }> } | { element: string; settings: Setting[] }

/** Die Zeilen der Hinweise: Einstellungen, die an einem Element entfallen, stehen in einer Zeile. */
export function hintLines(hints: readonly SkillHint[], name: ElementName, labels: Labels): string[] {
  const lines: HintLine[] = []
  const dropped = new Map<string, Setting[]>()
  for (const hint of hints) {
    if (hint.reason !== 'setting-dropped') {
      lines.push({ hint })
      continue
    }
    const settings = dropped.get(hint.elementId)
    if (settings) settings.push(hint.setting)
    else {
      const next = [hint.setting]
      dropped.set(hint.elementId, next)
      lines.push({ element: hint.elementId, settings: next })
    }
  }
  return lines.map((line) => {
    if ('hint' in line) return hintLine(line.hint, name, labels)
    const settings = SETTINGS.filter((setting) => line.settings.includes(setting))
    return labels.hint['setting-dropped'](settings, name(line.element))
  })
}

function hintLine(hint: Exclude<SkillHint, { reason: 'setting-dropped' }>, name: ElementName, labels: Labels) {
  const t = labels.hint
  if (hint.reason === 'file-missing') return t[hint.reason](hint.path, name(hint.elementId))
  if (hint.reason === 'skill-missing') return t[hint.reason](hint.skill, name(hint.elementId))
  if (hint.reason === 'placeholder-command') return t[hint.reason](hint.command, name(hint.elementId))
  return t[hint.reason](name(hint.flowId))
}

/** Was in jeder Liste steht, einmal; je Liste der Rest. Bei weniger als zwei Listen teilt keine etwas. */
export function splitShared(lists: readonly (readonly string[])[]): { shared: string[]; own: string[][] } {
  const [first, ...rest] = lists
  const shared = first && rest.length ? first.filter((item) => rest.every((list) => list.includes(item))) : []
  return { shared, own: lists.map((list) => list.filter((item) => !shared.includes(item))) }
}

/** Ein Ziel, für das der Dialog schreibt: nicht beim Entfernen und nicht gesperrt. */
const writesTarget = (target: SkillTargetStatus, mode: SkillMode) => mode !== 'remove' && !targetLocked(target, mode)

/** Formfehler und Hinweise als Zeilen. */
export interface SkillFindings {
  errors: string[]
  hints: string[]
}

/**
 * Was die schreibenden Ziele melden: was alle teilen, einmal über den Zielen (`shared`), je Ziel der Rest (`own`).
 * Gesperrte Ziele und Entfernen melden nichts.
 */
export function skillFindings(
  targets: readonly SkillTargetStatus[],
  mode: SkillMode,
  name: ElementName,
  labels: Labels
): { shared: SkillFindings; own: Partial<Record<SkillTarget, SkillFindings>> } {
  const writing = targets.filter((target) => writesTarget(target, mode))
  const errors = splitShared(writing.map((target) => target.errors.map((error) => errorText(error, labels))))
  const hints = splitShared(writing.map((target) => hintLines(target.hints, name, labels)))
  const own = Object.fromEntries(
    writing.map((target, at) => [target.target, { errors: errors.own[at] ?? [], hints: hints.own[at] ?? [] }])
  )
  return { shared: { errors: errors.shared, hints: hints.shared }, own }
}

/** Die Agenten, die einen Ordner lesen (S12), als Wort aus den Namen der Anbieter. */
export function agentLabel(target: SkillTarget, providers: Messages['providerSettings'], labels: Labels): string {
  if (target === 'claude') return providers.claude
  return [providers.codex, providers.gemini, labels.otherAgents].join(' · ')
}

/** Ein Diff für alle gewählten Ziele mit denselben Änderungen, überschrieben mit ihren Pfaden. */
export interface SkillDiffGroup {
  paths: string[]
  changes: SkillFileChange[]
  /** Beim Entfernen: was an Handarbeit wegfällt, nicht was Minimap schreibt (F6). */
  lost: boolean
}

const changesOf = (target: SkillTargetStatus) =>
  renamesFolder(target) && target.rename ? target.rename.changes : target.changes

/** Was ein gewähltes Ziel zeigt: beim Entfernen die verlorene Handarbeit, sonst was geschrieben wird. */
const shownChanges = (target: SkillTargetStatus, mode: SkillMode) =>
  mode === 'remove' ? target.lost : writesTarget(target, mode) ? changesOf(target) : null

/** Die Diffs der gewählten Ziele, die schreiben oder Handarbeit verlieren; gleicher Inhalt steht einmal (F5, F6). */
export function diffGroups(
  targets: readonly SkillTargetStatus[],
  selected: readonly SkillTarget[],
  mode: SkillMode
): SkillDiffGroup[] {
  const groups = new Map<string, SkillDiffGroup>()
  for (const target of targets) {
    const changes = selected.includes(target.target) ? shownChanges(target, mode) : null
    if (!changes) continue
    const key = JSON.stringify(changes)
    const path = skillFolderPath(target.target, target.folder)
    const group = groups.get(key)
    if (group) group.paths.push(path)
    else groups.set(key, { paths: [path], changes, lost: mode === 'remove' })
  }
  return [...groups.values()]
}

/**
 * Die Vorwahl des Dialogs: wie `preselect`, nur ein abweichender Ordner bleibt auch beim Entfernen ungewählt,
 * denn mit ihm fällt Handarbeit weg (F6).
 */
export function dialogPreselect(
  targets: readonly SkillTargetStatus[],
  connected: readonly SkillTarget[],
  mode: SkillMode
): SkillTarget[] {
  const modified = (target: SkillTarget) =>
    targets.some((item) => item.target === target && item.status.state === 'modified')
  return preselect(targets, connected, mode).filter((target) => mode !== 'remove' || !modified(target))
}
