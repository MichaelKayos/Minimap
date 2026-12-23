/**
 * Workflow als Skill in der Bibliothek (workflows/32, S12, S15–S17): welche Zeile den Zustand trägt, welches
 * Wort sie zeigt, welche Einträge das Menü bietet, welche Ziele der Dialog vorwählt und was „Speichern“
 * schickt. Rein; den Stand je Ziel liefert `workflows.skillState`.
 */
import { languageNames, type Language, type Messages } from '../../../shared/i18n'
import type {
  SkillError,
  SkillInstallState,
  SkillStatus,
  SkillTarget,
  SkillTargetStatus,
  SkillWriteReason,
  SkillWriteResult
} from '../../../shared/workflows/skill'
import type { Entry } from './library'

type Labels = Messages['workflows']['skillDialog']
export type SkillMode = 'save' | 'update' | 'remove'
/** Das Wort an der Zeile: nur, wenn ein eigener Skill liegt. */
type SkillRowWord = 'current' | 'outdated' | 'modified'
/** Was die Bibliothek je Workflow weiß: das Wort, ob es etwas zu entfernen gibt, und die Sprache des Skills (S10). */
export interface SkillRow {
  word: SkillRowWord | undefined
  installed: boolean
  /** Die Sprache der eigenen Ordner, wenn sie sich erkennen lässt und alle sie teilen; sonst `undefined`. */
  language: Language | undefined
  /** Die installierte Fassung eines veralteten Skills, wenn alle veralteten Ziele sie teilen (S4). */
  from: string | undefined
  /** Eigene Skills gegen die Ziele, die einen tragen sollten: die der verbundenen Anbieter und die eigenen (S12). */
  written: number
  expected: number
  /** Der Zustand je eigenem oder erwartetem Ziel, für den Namen der Zeile. */
  targets: { target: SkillTarget; status: SkillInstallState }[]
}

/** Die Ordner der Ziele im Projekt (S12). */
const SKILL_ROOTS: Record<SkillTarget, string> = { claude: '.claude/skills/', agents: '.agents/skills/' }
export const skillFolderPath = (target: SkillTarget, folder: string) => SKILL_ROOTS[target] + folder + '/'

const byVersion = (a: Entry, b: Entry) => (b.version ?? '').localeCompare(a.version ?? '', undefined, { numeric: true })

/**
 * Die neueste veröffentlichte Fassung eines Workflows, nicht archiviert. Es gibt kein Datum der
 * Veröffentlichung; die Fassungen ordnen sich wie bei der Paketprüfung nach ihrem Namen, mit Zahlen (v2 < v10).
 */
export function newestPublished(items: readonly Entry[], id: string): Entry | undefined {
  return items.filter((item) => item.id === id && item.version && !item.archived).sort(byVersion)[0]
}

/** Je Workflow die Zeile der neuesten veröffentlichten Fassung; nur sie trägt Wort und Einträge. */
export function skillEntries(items: readonly Entry[]): Entry[] {
  const ids = new Set(items.filter((item) => item.version).map((item) => item.id))
  return [...ids].flatMap((id) => newestPublished(items, id) ?? [])
}

const own = (status: SkillInstallState): status is Extract<SkillInstallState, { state: SkillRowWord }> =>
  status.state !== 'missing' && status.state !== 'foreign'
const RANK: Record<SkillRowWord, number> = { current: 0, outdated: 1, modified: 2 }

/** Das ungünstigere Wort über die eigenen Ziele. */
function worstWord(states: readonly SkillInstallState[]): SkillRowWord | undefined {
  let word: SkillRowWord | undefined
  for (const state of states) if (own(state) && (!word || RANK[state.state] > RANK[word])) word = state.state
  return word
}

/** Eine gemeinsame Antwort oder keine: die Sprache der eigenen Ordner, die Fassung der veralteten. */
function shared<T>(values: readonly (T | null | undefined)[]): T | undefined {
  const set = new Set(values.filter((value): value is T => value !== null && value !== undefined && value !== ''))
  return set.size === 1 ? [...set][0] : undefined
}

/**
 * Das ungünstigere Wort über die Ziele; nicht eingerichtete und fremde zählen nicht. Ein Skill in der
 * anderen Sprache derselben Fassung ist aktuell (S4, S10). Fehlt einem erwarteten Ziel der Skill, zählt die
 * Zeile es mit (S4: nie still); ohne Antwort zu den Anbietern (`connected` fehlt) gilt nur, was liegt.
 */
export function skillRow(
  status: SkillStatus | undefined,
  connected: readonly SkillTarget[] | undefined
): SkillRow | undefined {
  if (!status || 'reason' in status) return undefined
  const mine = status.targets.filter((item) => own(item.status))
  const word = worstWord(mine.map((item) => item.status))
  const listed = status.targets.filter((item) => own(item.status) || (connected ?? []).includes(item.target))
  const outdated = mine.map((item) => (item.status.state === 'outdated' ? item.status.installed : undefined))
  return {
    word,
    installed: !!word,
    language: shared(mine.map((item) => item.language)),
    from: word === 'outdated' ? shared(outdated) : undefined,
    written: mine.length,
    expected: connected ? listed.length : mine.length,
    targets: listed.map(({ target, status: state }) => ({ target, status: state }))
  }
}

/** Das Wort an der Zeile (S15): Zustand, beim veralteten die installierte Fassung, bei fehlenden Zielen die Zahl. */
export function skillRowWords(row: SkillRow, labels: Labels): string | undefined {
  if (!row.word) return undefined
  const parts = [labels.row, labels.states[row.word]]
  if (row.from) parts.push(row.from)
  if (row.written < row.expected) parts.push(labels.rowCount(row.written, row.expected))
  return parts.join(' · ')
}

/** Der Zustand je Ziel, für den Namen und den Titel der Zeile. */
export function skillRowDetail(row: SkillRow, labels: Labels): string {
  return row.targets.map(({ target, status }) => SKILL_ROOTS[target] + ' · ' + stateWords(status, labels)).join(', ')
}

/**
 * Die Einträge im Menü der neuesten Fassung (S15): speichern ohne Skill, sonst aktualisieren und entfernen.
 * Solange die Zeile nicht gelesen ist oder das Lesen scheiterte, keine.
 */
export function skillMenu(row: SkillRow | undefined): SkillMode[] {
  if (!row) return []
  return row.installed ? ['update', 'remove'] : ['save']
}

/**
 * Welche Anbieter welches Ziel lesen (S12): Claude Code nur `.claude/skills/`, Codex und Gemini CLI
 * `.agents/skills/`. Ollama liest keine Skills, ein unbekannter Anbieter zählt nicht.
 */
const SKILL_READERS: Readonly<Record<string, SkillTarget>> = { claude: 'claude', codex: 'agents', gemini: 'agents' }

export function connectedTargets(instanceIds: readonly string[]): SkillTarget[] {
  const targets = new Set(instanceIds.flatMap((id) => (Object.hasOwn(SKILL_READERS, id) ? [SKILL_READERS[id]] : [])))
  return (['claude', 'agents'] as const).filter((target) => targets.has(target))
}

/**
 * Ein Ziel, das sich in diesem Modus nicht wählen lässt: fremd, schon aktuell in der gewählten Sprache, oder
 * nichts zu entfernen. Aktuell in der anderen Sprache bleibt wählbar, um die Sprache zu wechseln (S10).
 */
export function targetLocked(target: SkillTargetStatus, mode: SkillMode): boolean {
  if (target.status.state === 'foreign') return true
  if (mode === 'remove') return !own(target.status)
  return target.unchanged
}

/**
 * Die Vorwahl (S12): beim Speichern die Ziele der verbundenen Anbieter; beim Aktualisieren dazu jedes veraltete.
 * Abweichende, umzubenennende und aktuelle in der anderen Sprache wählt nur der Nutzer, Entfernen nimmt jeden eigenen.
 */
export function preselect(targets: readonly SkillTargetStatus[], connected: readonly SkillTarget[], mode: SkillMode) {
  return targets
    .filter((item) => {
      if (targetLocked(item, mode)) return false
      if (mode === 'remove') return true
      if (item.status.state === 'modified' || item.status.state === 'current') return false
      return connected.includes(item.target) || (mode === 'update' && item.status.state === 'outdated')
    })
    .map((item) => item.target)
}

/** Nach einer neuen Lesung bleibt die Wahl des Nutzers, soweit die Ziele noch wählbar sind. */
export function keepSelection(
  selected: readonly SkillTarget[],
  targets: readonly SkillTargetStatus[],
  mode: SkillMode
) {
  return selected.filter((target) => targets.some((item) => item.target === target && !targetLocked(item, mode)))
}

/** Die Ziele des Dialogs; ohne Ordner oder ohne Fassung keine. */
export function dialogTargets(status: SkillStatus | undefined): SkillTargetStatus[] {
  return status && !('reason' in status) ? status.targets : []
}

/** Ein Ziel, das „Speichern“ umbenennt (S5): nur nach einer Umbenennung, nicht bei einem von Hand geänderten Ordner. */
export const renamesFolder = (item: SkillTargetStatus) =>
  item.status.state === 'modified' && item.status.reason === 'renamed' && !!item.rename

/** Was „Speichern“ schickt und ob es darf: Formfehler sperren, Hinweise nicht (S17). */
export function skillPlan(targets: readonly SkillTargetStatus[], selected: readonly SkillTarget[], mode: SkillMode) {
  const chosen = targets.filter((item) => selected.includes(item.target) && !targetLocked(item, mode))
  const writes = chosen.filter((item) => !renamesFolder(item))
  const replace =
    mode === 'remove'
      ? chosen.some((item) => item.status.state === 'modified')
      : writes.some((item) => item.status.state === 'modified')
  const blocked = mode !== 'remove' && chosen.some((item) => item.errors.length > 0)
  return {
    writes: mode === 'remove' ? [] : writes.map(({ target, token }) => ({ target, token })),
    renames: mode === 'remove' ? [] : chosen.filter(renamesFolder).map(({ target, token }) => ({ target, token })),
    removes:
      mode === 'remove'
        ? chosen.map(({ target, folder, removeToken }) => ({ target, folder, token: removeToken }))
        : [],
    replace,
    ready: chosen.length > 0 && !blocked
  }
}

/** Die Beschriftung von „Speichern“: „Ersetzen“, wenn ein abweichender Ordner überschrieben wird. */
export function confirmText(mode: SkillMode, replace: boolean, labels: Labels): string {
  if (mode === 'remove') return labels.confirm.remove
  return replace ? labels.confirm.replace : labels.confirm[mode]
}

/** Der Zustand eines Ziels als Wort, mit dem Grund oder der installierten Fassung. */
export function stateWords(status: SkillInstallState, labels: Labels): string {
  const word = labels.states[status.state]
  if (status.state === 'outdated') return word + ' · ' + labels.installed(status.installed)
  if (status.state === 'modified') return word + ' · ' + labels.modified[status.reason]
  if (status.state === 'foreign') return word + ' · ' + labels.foreign[status.reason]
  return word
}

/** Das Wort eines Ziels im Dialog; aktuell in der anderen Sprache nennt die Sprache. */
export function targetWords(target: SkillTargetStatus, labels: Labels): string {
  const word = stateWords(target.status, labels)
  const other = target.status.state === 'current' && !target.unchanged && target.language
  return other ? word + ' · ' + languageNames[other] : word
}

export function errorText(error: SkillError, labels: Labels): string {
  const t = labels.error
  if (error.reason === 'name-not-folder') return t[error.reason](error.name, error.folder)
  if (error.reason === 'description-too-long') return t[error.reason](error.length)
  if (error.reason === 'key-not-allowed') return t[error.reason](error.key)
  if (error.reason === 'too-many-lines') return t[error.reason](error.lines)
  if (error.reason === 'reference-too-deep') return t[error.reason](error.path)
  return t[error.reason]
}

/** Ein gescheitertes Ziel: Pfad und Grund als Wort. */
export interface SkillFailure {
  target: SkillTarget
  reason: SkillWriteReason
}

/** Die Ergebnisse aller Anfragen; `undefined` heißt, eine Anfrage kam nicht an oder wurde abgelehnt. */
export function skillFailures(results: readonly (SkillWriteResult | undefined)[]): SkillFailure[] | undefined {
  const failures: SkillFailure[] = []
  for (const result of results) {
    if (!result || 'reason' in result) return undefined
    for (const item of result.results) if ('reason' in item) failures.push(item)
  }
  return failures
}

export const reasonText = (reason: SkillWriteReason, labels: Labels) => labels.reasons[reason]
