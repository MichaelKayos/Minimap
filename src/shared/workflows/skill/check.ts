/**
 * Prüfung vor dem Schreiben (workflows/30, S17): Formfehler sperren das Schreiben, Hinweise nicht.
 * Rein und ohne Daten des Workflows für die Fehler, damit sie auch für einen Skill von Hand gilt
 * (`minimap-tickets`, setup-onboarding/07). Die Hinweise entstehen aus den Notizen beim Erzeugen (29)
 * und einer Nachschau, was im Projekt da ist. Gründe aus geschlossenen Mengen, den Text bringt der Katalog.
 */
import { normalised, SKILL_FILE, splitFrontmatter, type SkillFile } from './document'
import { readFrontmatter, type Frontmatter } from './frontmatter'
import { isSkillName } from './name'
import type { SkillNote, SkillTarget } from './types'

/** Höchstens so viele Zeilen hat `SKILL.md`, Frontmatter eingeschlossen (S17). */
export const MAX_SKILL_LINES = 500
/** Höchstens so viele Zeichen (Codepunkte) hat `description` (S17). */
export const MAX_DESCRIPTION_CHARS = 1024

const COMMON_KEYS = ['name', 'description', 'metadata']
/** Die Schlüssel der Frontmatter, die ein Ziel erlaubt (S11). */
const ALLOWED_KEYS: Record<SkillTarget, readonly string[]> = {
  claude: [...COMMON_KEYS, 'disable-model-invocation'],
  agents: COMMON_KEYS
}

export type SkillError =
  | { reason: 'skill-file-missing' }
  | { reason: 'frontmatter-invalid' }
  | { reason: 'name-invalid' }
  | { reason: 'name-not-folder'; name: string; folder: string }
  | { reason: 'description-empty' }
  | { reason: 'description-too-long'; length: number }
  | { reason: 'key-not-allowed'; key: string }
  | { reason: 'too-many-lines'; lines: number }
  | { reason: 'reference-too-deep'; path: string }

export type SkillHint =
  | { reason: 'file-missing'; elementId: string; path: string }
  | { reason: 'skill-missing'; elementId: string; skill: string; workflowId?: string }
  | { reason: 'setting-dropped'; elementId: string; setting: 'model' | 'effort' }
  | { reason: 'loop-without-limit'; flowId: string }
  | { reason: 'placeholder-command'; elementId: string; command: string }

/** Was im Projekt da ist; der Aufrufer schaut nach, die Prüfung bleibt rein. */
export interface SkillLookup {
  /** Eine Datei relativ zur Wurzel des Projekts. */
  fileExists: (path: string) => boolean
  /** Ein Skill dieses Namens in einem der Skill-Ordner. */
  skillExists: (name: string) => boolean
}

export interface SkillCheckInput {
  files: readonly SkillFile[]
  target: SkillTarget
  /** Der Name des Ordners, in den der Skill geschrieben wird (ohne Pfad). */
  folder: string
  /** Die Notizen beim Erzeugen; ein Skill von Hand hat keine. */
  notes?: readonly SkillNote[]
  /** Ohne Nachschau bleiben Hinweise auf fehlende Dateien und Skills aus, die nur sie kennt. */
  lookup?: SkillLookup
}

export interface SkillCheck {
  errors: SkillError[]
  hints: SkillHint[]
  /** Geschrieben werden darf, wenn kein Formfehler da ist. */
  writable: boolean
}

function nameErrors(head: Frontmatter, folder: string): SkillError[] {
  const name = head.entries.get('name')
  if (typeof name !== 'string' || !isSkillName(name)) return [{ reason: 'name-invalid' }]
  return name === folder ? [] : [{ reason: 'name-not-folder', name, folder }]
}

function descriptionErrors(head: Frontmatter): SkillError[] {
  const description = head.entries.get('description')
  if (typeof description !== 'string' || !description.trim()) return [{ reason: 'description-empty' }]
  const length = Array.from(description).length
  return length > MAX_DESCRIPTION_CHARS ? [{ reason: 'description-too-long', length }] : []
}

function keyErrors(head: Frontmatter, target: SkillTarget): SkillError[] {
  const allowed = ALLOWED_KEYS[target]
  return [...head.entries.keys()]
    .filter((key) => !allowed.includes(key))
    .map((key) => ({ reason: 'key-not-allowed', key }))
}

/** `metadata` ist, wenn vorhanden, ein Abschnitt mit Werten in einer Zeile. */
const metadataReadable = (head: Frontmatter) => {
  const metadata = head.entries.get('metadata')
  return metadata === undefined || metadata instanceof Map
}

function frontmatterErrors(skillMd: string, input: SkillCheckInput): SkillError[] {
  const head = readFrontmatter(skillMd)
  if (!head || !metadataReadable(head)) return [{ reason: 'frontmatter-invalid' }]
  return [...nameErrors(head, input.folder), ...descriptionErrors(head), ...keyErrors(head, input.target)]
}

function lineErrors(skillMd: string): SkillError[] {
  const lines = normalised(skillMd).replace(/\n$/, '').split('\n').length
  return lines > MAX_SKILL_LINES ? [{ reason: 'too-many-lines', lines }] : []
}

/** Ein Pfad im Ordner des Skills ohne `./`, Anker und Abfrage; nach außen oder absolut: `undefined`. */
function insidePath(target: string): string | undefined {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || /^[#/\\]/.test(target)) return undefined
  const path = target.replace(/[?#].*$/, '').replace(/^(?:\.\/)+/, '')
  return path && !path.startsWith('../') ? path : undefined
}

const tooDeep = (path: string) => path.split('/').length > 2

/**
 * Die Linkziele in `SKILL.md`, die der Skill selbst setzt. Zitate (`> `) und Code tragen Text des
 * Nutzers (Prompts, Befehle, S9); ein Link darin ist kein Verweis des Skills.
 */
function linkTargets(skillMd: string): string[] {
  const text = normalised(skillMd)
  let fence: string | undefined
  return (splitFrontmatter(text)?.rest ?? text)
    .split('\n')
    .filter((line) => {
      const next = fenceAfter(fence, line)
      const outside = next === fence && !fence
      fence = next
      return outside && !/^ {0,3}>/.test(line)
    })
    .flatMap(linksIn)
}

/** Der offene Zaun nach dieser Zeile: geöffnet, geschlossen (gleiches Zeichen, mindestens so lang) oder gleich. */
function fenceAfter(fence: string | undefined, line: string): string | undefined {
  const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
  if (!marker) return fence
  if (!fence) return marker
  return marker[0] === fence[0] && marker.length >= fence.length ? undefined : fence
}

/** Die Linkziele einer Zeile außerhalb von Code in Backticks; `\]` (maskiert) schließt keinen Linktext. */
function linksIn(line: string): string[] {
  const text = line.replace(/(`+).*?(?<!`)\1(?!`)/g, '')
  return [...text.matchAll(/(?<!\\)(?:\\\\)*\]\(\s*(?:<([^>]*)>|([^)\s]+))/g)].map((link) => link[1] ?? link[2] ?? '')
}

function depthErrors(files: readonly SkillFile[], skillMd: string): SkillError[] {
  const linked = linkTargets(skillMd).flatMap((target) => insidePath(target) ?? [])
  const deep = [...files.map((file) => file.path), ...linked].filter(tooDeep)
  return [...new Set(deep)].map((path) => ({ reason: 'reference-too-deep', path }))
}

function skillHint(elementId: string, skill: string, lookup: SkillLookup | undefined): SkillHint[] {
  return lookup && !lookup.skillExists(skill) ? [{ reason: 'skill-missing', elementId, skill }] : []
}

function callHint(note: Extract<SkillNote, { kind: 'call' }>, lookup: SkillLookup | undefined): SkillHint[] {
  const missing = !note.resolved || (lookup !== undefined && !lookup.skillExists(note.skill))
  return missing
    ? [{ reason: 'skill-missing', elementId: note.elementId, skill: note.skill, workflowId: note.workflowId }]
    : []
}

function hintsOf(note: SkillNote, lookup: SkillLookup | undefined): SkillHint[] {
  switch (note.kind) {
    case 'dropped':
      return [{ reason: 'setting-dropped', elementId: note.elementId, setting: note.setting }]
    case 'loop':
      return [{ reason: 'loop-without-limit', flowId: note.flowId }]
    case 'call':
      return callHint(note, lookup)
    case 'skill':
      return skillHint(note.elementId, note.skill, lookup)
    case 'placeholder':
      return [{ reason: 'placeholder-command', elementId: note.elementId, command: note.command }]
    case 'file':
      return lookup && !lookup.fileExists(note.path)
        ? [{ reason: 'file-missing', elementId: note.elementId, path: note.path }]
        : []
  }
}

function errorsOf(input: SkillCheckInput): SkillError[] {
  const skillMd = input.files.find((file) => file.path === SKILL_FILE)?.text
  if (skillMd === undefined) return [{ reason: 'skill-file-missing' }]
  return [...frontmatterErrors(skillMd, input), ...lineErrors(skillMd), ...depthErrors(input.files, skillMd)]
}

/** Prüft einen Skill vor dem Schreiben in den Ordner `folder` des Ziels. */
export function checkSkill(input: SkillCheckInput): SkillCheck {
  const errors = errorsOf(input)
  const hints = (input.notes ?? []).flatMap((note) => hintsOf(note, input.lookup))
  return { errors, hints, writable: errors.length === 0 }
}
