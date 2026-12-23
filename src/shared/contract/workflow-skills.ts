/**
 * Schemas für Workflows als Skill-Ordner (workflows/31, ADR 0035): Zustand je Ziel mit Diffs und
 * Prüfung, Schreiben, Umbenennen und Entfernen nach Bestätigung. Die Anfragen stehen in `workflows.ts`.
 * Die Umgebung ist die des Fensters, nie ein Pfad aus der Anfrage.
 */
import * as v from 'valibot'
import { LANGUAGES } from '../i18n'
import {
  FOREIGN_REASONS,
  MODIFIED_REASONS,
  SKILL_TARGETS,
  SKILL_WRITE_REASONS,
  type SkillError,
  type SkillHint,
  type SkillInstallState,
  type SkillStatus,
  type SkillWriteResult
} from '../workflows/skill'
import { schemaOf } from './define'
import { diffView } from './git'
import { name } from './values'

const key = v.pipe(name, v.nonEmpty(), v.regex(/^\S+$/))
const target = v.picklist(SKILL_TARGETS)
const token = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
/** Ein Ziel höchstens einmal je Anfrage. */
const unique = <T extends { target: string }>(items: T[]) =>
  new Set(items.map((item) => item.target)).size === items.length

const request = {
  id: key,
  version: key,
  /** Ohne Angabe die Sprache der App (S10). */
  language: v.exactOptional(v.picklist(LANGUAGES)),
  replace: v.boolean()
}

export const skillRequest = v.strictObject({ id: key, version: key, language: request.language })

export const skillCommand = v.strictObject({
  ...request,
  targets: v.pipe(v.array(v.strictObject({ target, token })), v.minLength(1), v.maxLength(2), v.check(unique))
})

export const skillRemoval = v.strictObject({
  id: key,
  replace: v.boolean(),
  targets: v.pipe(
    v.array(v.strictObject({ target, folder: v.pipe(name, v.nonEmpty()), token })),
    v.minLength(1),
    v.maxLength(2),
    v.check(unique)
  )
})

const installState = schemaOf<SkillInstallState>()(
  v.variant('state', [
    v.object({ state: v.literal('missing') }),
    v.object({ state: v.literal('current') }),
    v.object({ state: v.literal('outdated'), installed: v.string() }),
    v.object({ state: v.literal('modified'), reason: v.picklist(MODIFIED_REASONS) }),
    v.object({ state: v.literal('foreign'), reason: v.picklist(FOREIGN_REASONS) })
  ])
)

const skillError = schemaOf<SkillError>()(
  v.variant('reason', [
    v.object({ reason: v.literal('skill-file-missing') }),
    v.object({ reason: v.literal('frontmatter-invalid') }),
    v.object({ reason: v.literal('name-invalid') }),
    v.object({ reason: v.literal('description-empty') }),
    v.object({ reason: v.literal('name-not-folder'), name: v.string(), folder: v.string() }),
    v.object({ reason: v.literal('description-too-long'), length: v.number() }),
    v.object({ reason: v.literal('key-not-allowed'), key: v.string() }),
    v.object({ reason: v.literal('too-many-lines'), lines: v.number() }),
    v.object({ reason: v.literal('reference-too-deep'), path: v.string() })
  ])
)

const skillHint = schemaOf<SkillHint>()(
  v.variant('reason', [
    v.object({ reason: v.literal('file-missing'), elementId: v.string(), path: v.string() }),
    v.object({
      reason: v.literal('skill-missing'),
      elementId: v.string(),
      skill: v.string(),
      workflowId: v.exactOptional(v.string())
    }),
    v.object({ reason: v.literal('setting-dropped'), elementId: v.string(), setting: v.picklist(['model', 'effort']) }),
    v.object({ reason: v.literal('loop-without-limit'), flowId: v.string() }),
    v.object({ reason: v.literal('placeholder-command'), elementId: v.string(), command: v.string() })
  ])
)

const change = v.object({ path: v.string(), change: v.picklist(['added', 'changed', 'removed']), diff: diffView })

const notOpen = v.object({ reason: v.literal('folder-not-open') })
const removable = v.object({
  target,
  folder: v.string(),
  status: installState,
  removeToken: v.string(),
  removes: v.array(v.string())
})

export const skillStatus = schemaOf<SkillStatus>()(
  v.union([
    notOpen,
    v.object({ reason: v.literal('not-published'), removable: v.array(removable) }),
    v.object({
      name: v.string(),
      targets: v.array(
        v.object({
          target,
          folder: v.string(),
          status: installState,
          token: v.string(),
          removeToken: v.string(),
          changes: v.array(change),
          removes: v.array(v.string()),
          rename: v.nullable(v.object({ folder: v.string(), changes: v.array(change) })),
          errors: v.array(skillError),
          hints: v.array(skillHint),
          language: v.nullable(v.picklist(LANGUAGES)),
          unchanged: v.boolean(),
          lost: v.nullable(v.array(change))
        })
      )
    })
  ])
)

export const skillWriteResult = schemaOf<SkillWriteResult>()(
  v.union([
    v.object({ reason: v.picklist(['folder-not-open', 'not-published']) }),
    v.object({
      results: v.array(
        v.union([
          v.object({ target, ok: v.literal(true) }),
          v.object({ target, reason: v.picklist(SKILL_WRITE_REASONS) })
        ])
      )
    })
  ])
)
