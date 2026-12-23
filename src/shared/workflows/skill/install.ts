/**
 * Zustand eines Skill-Ordners je Ziel (workflows/31, S1, S4, S5, ADR 0035): rein aus dem, was auf der
 * Platte liegt, und dem, was Minimap aus der gewählten veröffentlichten Fassung schreiben würde. Lesen
 * und Schreiben stehen in `src/main/workflows/skills/`; hier die geschlossenen Mengen, die Hauptprozess
 * und Oberfläche teilen.
 */
import type { Refused } from '../../file-problem'
import type { Language } from '../../i18n'
import type { DiffView } from '../../git/diff-lines'
import type { SkillError, SkillHint } from './check'
import { disableLine, normalised, SKILL_FILE, verifySkill, type SkillFile } from './document'
import { readFrontmatter } from './frontmatter'
import type { SkillTarget } from './types'

/** Die Ziele in der Reihenfolge der Anzeige (S12). */
export const SKILL_TARGETS = ['claude', 'agents'] as const satisfies readonly SkillTarget[]

/**
 * Warum ein Ordner nicht Minimap gehört (`foreign`), als geschlossene Menge:
 * - `unmarked`: `SKILL.md` fehlt, ist unlesbar oder trägt keinen Marker `minimap-workflow`.
 * - `other-workflow`: Der Marker nennt einen anderen Workflow.
 * - `link`: Auf dem Weg oder im Ordner liegt ein Verweis oder etwas, das weder Datei noch Ordner ist.
 * - `unreadable`: Eine Datei im Ordner ist kein Text, zu groß, oder der Ordner hat zu viele Dateien.
 */
export const FOREIGN_REASONS = ['unmarked', 'other-workflow', 'link', 'unreadable'] as const
type ForeignReason = (typeof FOREIGN_REASONS)[number]

/** Warum ein eigener Ordner *abweichend* ist: von Hand geändert (`edited`) oder der Workflow ist umbenannt (`renamed`, S5). */
export const MODIFIED_REASONS = ['edited', 'renamed'] as const
type ModifiedReason = (typeof MODIFIED_REASONS)[number]

/**
 * Zustand eines Ziels: `missing` *nicht eingerichtet*, `current` *aktuell* (die Bytes dieser Fassung, in
 * einer der Sprachen), `outdated` *veraltet* (eine andere Fassung, oder dieselbe ergäbe in keiner Sprache
 * diese Bytes), `modified`
 * *abweichend*, `foreign` ein Ordner gleichen Namens, der Minimap nicht gehört; er wird nie geschrieben
 * oder entfernt.
 */
export type SkillInstallState =
  | { state: 'missing' }
  | { state: 'current' }
  | { state: 'outdated'; installed: string }
  | { state: 'modified'; reason: ModifiedReason }
  | { state: 'foreign'; reason: ForeignReason }

/** Was auf der Platte liegt: nichts, ein Ordner mit seinen Dateien (Text wie gelesen) oder ein gesperrter Ordner. */
type SkillFolderRead =
  | { kind: 'missing' }
  | { kind: 'folder'; files: readonly SkillFile[] }
  | { kind: 'blocked'; reason: 'link' | 'unreadable' }

/** Der Marker in der Frontmatter einer `SKILL.md` (S4); `undefined`, wenn keiner da ist. */
export function readSkillMarker(skillMd: string): { workflow: string; version: string | undefined } | undefined {
  const metadata = readFrontmatter(skillMd)?.entries.get('metadata')
  if (!(metadata instanceof Map)) return undefined
  const workflow: unknown = metadata.get('minimap-workflow')
  const version: unknown = metadata.get('minimap-version')
  if (typeof workflow !== 'string' || !workflow) return undefined
  return { workflow, version: typeof version === 'string' ? version : undefined }
}

export const sameSkillFiles = (a: readonly SkillFile[], b: readonly SkillFile[]) => {
  const key = (files: readonly SkillFile[]) =>
    JSON.stringify([...files].map((file) => [file.path, normalised(file.text)]).sort())
  return key(a) === key(b)
}

export interface SkillStateInput {
  workflowId: string
  /** Die gewählte veröffentlichte Fassung. */
  version: string
  /** Das Ziel des Ordners: nur `claude` bekommt je nach Workflow die Zeile `disable-model-invocation`. */
  target: SkillTarget
  /** Der Ordner (Name) des Skills in diesem Ziel: der gemerkte oder der abgeleitete. */
  folder: string
  /** Der Name, den der Workflow-Name heute ergäbe (S5). */
  derived: string
  read: SkillFolderRead
  /** Was Minimap in den Ordner schreiben würde. */
  expected: readonly SkillFile[]
  /** Dieselbe Fassung in den anderen Sprachen (S10): gleiche Bytes in einer davon sind auch aktuell. */
  others?: readonly (readonly SkillFile[])[]
}

const disableOf = (files: readonly SkillFile[]) => {
  const skillMd = files.find((file) => file.path === SKILL_FILE)
  return skillMd && disableLine(skillMd.text)
}

/**
 * Hat jemand die Zeile `disable-model-invocation` von Hand gesetzt, gelöscht oder geändert? Der
 * Fingerabdruck übergeht sie, damit beide Ziele ihn teilen. Bei gleicher Fassung zählt die Zeile, die
 * Minimap schriebe; bei einer anderen Fassung nur eine Zeile unter `.agents/skills/`, wo Minimap sie nie schreibt.
 */
function disableEdited(input: SkillStateInput, files: readonly SkillFile[], version: string | undefined): boolean {
  const installed = disableOf(files)
  if (version === input.version) return installed !== disableOf(input.expected)
  return input.target === 'agents' && installed !== undefined
}

/**
 * Von Hand geändert, ohne zu wissen, was Minimap schriebe (Entfernen, auch ohne gültige Fassung): der
 * Fingerabdruck passt nicht, oder unter `.agents/skills/` steht eine Zeile `disable-model-invocation`,
 * die Minimap dort nie schreibt. Den Marker prüft der Aufrufer vorher.
 */
export function editedOnDisk(target: SkillTarget, files: readonly SkillFile[]): boolean {
  return !verifySkill(files) || (target === 'agents' && disableOf(files) !== undefined)
}

/**
 * Der Zustand eines Ziels. Vorrang: fremd, von Hand geändert, umbenannt, andere Fassung, gleiche Bytes.
 * Zeilenenden zählen nicht (ein Checkout mit `autocrlf` ist aktuell).
 */
export function skillInstallState(input: SkillStateInput): SkillInstallState {
  const { read } = input
  if (read.kind === 'missing') return { state: 'missing' }
  if (read.kind === 'blocked') return { state: 'foreign', reason: read.reason }
  const skillMd = read.files.find((file) => file.path === SKILL_FILE)
  const marker = skillMd && readSkillMarker(skillMd.text)
  if (!marker) return { state: 'foreign', reason: 'unmarked' }
  if (marker.workflow !== input.workflowId) return { state: 'foreign', reason: 'other-workflow' }
  if (!verifySkill(read.files) || disableEdited(input, read.files, marker.version))
    return { state: 'modified', reason: 'edited' }
  if (input.folder !== input.derived) return { state: 'modified', reason: 'renamed' }
  if (marker.version !== input.version) return { state: 'outdated', installed: marker.version ?? '' }
  const same = [input.expected, ...(input.others ?? [])].some((files) => sameSkillFiles(read.files, files))
  return same ? { state: 'current' } : { state: 'outdated', installed: marker.version }
}

/**
 * Warum Minimap einen Skill-Ordner nicht schreibt, umbenennt oder entfernt, als geschlossene Menge:
 * - `foreign`: Der Ordner gehört Minimap nicht (`SkillInstallState` `foreign`).
 * - `skill-modified`: Der Ordner ist *abweichend*, und der Nutzer hat das Ersetzen nicht bestätigt.
 * - `skill-invalid`: Die Prüfung vor dem Schreiben (`checkSkill`) meldet Formfehler.
 * - `file-changed`: Der Ordner hat nicht mehr den Stand des gezeigten Diffs.
 * - `not-installed`: Es gibt nichts zu entfernen oder umzubenennen.
 * - `not-renamed`: Der Name passt schon zum Workflow.
 * - `name-taken`: Unter dem neuen Namen liegt schon etwas.
 * - `write-failed`: Das Schreiben ging nicht; der Ordner ist wieder, wie er war.
 * - `rollback-failed`: Das Schreiben ging nicht, und auch das Zurücknehmen nicht ganz.
 * - `rename-incomplete`: Der Skill steht vollständig unter dem neuen Namen, der alte Ordner ließ sich
 *   nicht (ganz) löschen; er bleibt unter seinem Namen und lässt sich einzeln entfernen.
 * - `not-published`: Die Fassung wurde zurückgezogen, während ein früheres Ziel derselben Anfrage schon
 *   geschrieben war; dieses Ziel bleibt, wie es war.
 */
export const SKILL_WRITE_REASONS = [
  'foreign',
  'skill-modified',
  'skill-invalid',
  'file-changed',
  'not-installed',
  'not-renamed',
  'name-taken',
  'write-failed',
  'rollback-failed',
  'rename-incomplete',
  'not-published'
] as const
export type SkillWriteReason = (typeof SKILL_WRITE_REASONS)[number]

/** Warum es gar keinen Zustand gibt: kein Ordner offen, oder die Fassung ist nicht (mehr) veröffentlicht. */
type SkillStatusReason = 'folder-not-open' | 'not-published'

/** Eine Datei, die sich ändert, mit ihrem Diff. */
export interface SkillFileChange {
  path: string
  change: 'added' | 'changed' | 'removed'
  diff: DiffView
}

/**
 * Der Stand eines Ziels für den Dialog: der Ordner (gemerkter oder abgeleiteter Name), der Zustand,
 * was Schreiben änderte, was Entfernen löschte und, nach einer Umbenennung, wohin der Ordner ginge.
 * `token` ist der Stand, gegen den Schreiben und Umbenennen rechnen, `removeToken` der fürs Entfernen.
 */
export interface SkillTargetStatus {
  target: SkillTarget
  folder: string
  status: SkillInstallState
  token: string
  removeToken: string
  changes: SkillFileChange[]
  removes: string[]
  rename: { folder: string; changes: SkillFileChange[] } | null
  errors: SkillError[]
  hints: SkillHint[]
  /**
   * Die Sprache, in der der eigene Ordner geschrieben ist, wenn Minimap sie an den Bytes erkennt (diese
   * oder die eingerichtete Fassung); sonst `null`. Der Dialog belegt damit seine Sprache vor (S10).
   */
  language: Language | null
  /** Schreiben in der gewählten Sprache änderte nichts: aktuell und in dieser Sprache. */
  unchanged: boolean
  /**
   * Was Entfernen eines *abweichenden* (von Hand geänderten) Ordners verwirft: je Datei der Diff vom
   * Eingerichteten (aus der eingerichteten Fassung neu erzeugt, erkannt am getragenen Fingerabdruck) zum
   * Stand auf der Platte. `null`, wenn der Ordner nicht von Hand geändert ist oder sich das Eingerichtete
   * nicht mehr erzeugen lässt (Fassung fehlt, Fingerabdruck passt in keiner Sprache).
   */
  lost: SkillFileChange[] | null
}

/** Ein eigener Ordner, den Entfernen löschen kann, auch ohne gültige veröffentlichte Fassung. */
export interface SkillRemovable {
  target: SkillTarget
  folder: string
  /** `modified` (von Hand geändert, Entfernen nur nach Bestätigung) oder `outdated` mit der eingerichteten Fassung. */
  status: SkillInstallState
  removeToken: string
  removes: string[]
}

/**
 * Der Zustand je Ziel, oder warum es keinen gibt. Ohne gültige Fassung (archiviert, gelöscht) bleiben
 * die eigenen Ordner entfernbar (`removable`), damit ein Skill nie ohne Weg zurück im Projekt liegt.
 */
export type SkillStatus =
  | { name: string; targets: SkillTargetStatus[] }
  | Refused<'folder-not-open'>
  | (Refused<'not-published'> & { removable: SkillRemovable[] })

/** Das Ergebnis je Ziel; die Ziele laufen einzeln, eines kann gelingen, während das andere scheitert. */
export type SkillTargetOutcome = { target: SkillTarget; ok: true } | { target: SkillTarget; reason: SkillWriteReason }

export type SkillWriteResult = { results: SkillTargetOutcome[] } | Refused<SkillStatusReason>
