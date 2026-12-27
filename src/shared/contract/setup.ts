/** Vertrag für die Einrichtung eines Ordners (setup-onboarding/01). */
import * as v from 'valibot'
import { FILE_REASONS } from '../file-problem'
import type { Language } from '../i18n'
import { setupTemplateIds, type SetupPlan, type SetupResult, type SetupStatus } from '../setup/model'
import { SKILL_WRITE_REASONS } from '../workflows/skill'
import { event, message, none, request, schemaOf } from './define'
import { path } from './values'

/**
 * Was der Dialog wählt: den Ticket-Ordner (ohne ihn gilt `.scratch` oder der
 * aus `.minimap/workflow.json`), die Sprache der Dateien (ohne sie die der
 * Oberfläche; setup-onboarding/05) und den Standard-Skill `minimap-tickets`
 * (ohne Haken nichts unter `.claude/` und `.agents/`; setup-onboarding/07).
 */
// Nur der Typ aus `../i18n`: Der Wert zöge die Kataloge in den Preload.
const languages = ['de', 'en'] as const satisfies readonly Language[]
const choice = v.object({
  root: v.optional(path),
  language: v.optional(v.picklist(languages)),
  ticketsSkill: v.optional(v.boolean())
})

const rootProblem = v.picklist(['invalid', 'outside', 'unsupported', 'not-folder', 'unreadable'])
const source = v.picklist(['builtin', 'user'])

const setupStatus = schemaOf<SetupStatus>()(
  v.object({ configured: v.boolean(), hintDismissed: v.boolean(), offered: v.boolean() })
)

const setupPlan = schemaOf<SetupPlan>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('ready'),
      root: v.string(),
      rootLocked: v.boolean(),
      agentFile: v.picklist(['AGENTS.md', 'CLAUDE.md']),
      items: v.array(
        v.object({
          path: v.string(),
          kind: v.picklist(['content', 'folder', 'workflow', 'template', 'record', 'skill']),
          action: v.picklist(['create', 'section', 'skip', 'done']),
          template: v.exactOptional(v.picklist(setupTemplateIds)),
          source: v.exactOptional(source)
        })
      )
    }),
    v.object({ kind: v.literal('configured'), newer: v.boolean() }),
    v.object({ kind: v.literal('invalid'), problem: rootProblem })
  ])
)

const setupResult = schemaOf<SetupResult>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('done'),
      created: v.array(v.string()),
      initPrompt: v.string(),
      ticket: v.optional(v.string())
    }),
    v.object({ kind: v.literal('configured'), newer: v.boolean() }),
    v.object({ kind: v.literal('invalid'), problem: rootProblem }),
    v.object({
      kind: v.literal('failed'),
      path: v.string(),
      reason: v.picklist(['outside', 'changed', 'exists', 'error']),
      fileReason: v.optional(v.picklist(FILE_REASONS)),
      skill: v.optional(v.picklist(SKILL_WRITE_REASONS)),
      message: v.optional(v.string()),
      created: v.array(v.string())
    })
  ])
)

export const setup = {
  /** Ist der Ordner eingerichtet, und ist der Hinweis für ihn ausgeblendet? */
  status: request('setup.status', { in: none, out: setupStatus, reads: true }),
  /** Was die Einrichtung täte, ohne zu schreiben. */
  plan: request('setup.plan', { in: choice, out: setupPlan, reads: true }),
  /** Richtet den Ordner ein. Schreibt nur Fehlendes; zuletzt `.minimap/setup.json`. */
  run: request('setup.run', { in: choice, out: setupResult }),
  /** Blendet den Hinweis für diesen Ordner aus, auf diesem Rechner. */
  dismissHint: message('setup.dismiss-hint', { in: none }),
  /** Der Dialog wurde für diesen Ordner von selbst geöffnet; er öffnet sich dort nicht noch einmal (setup-onboarding/02). */
  markOffered: message('setup.mark-offered', { in: none }),
  /** Der Stand hat sich geändert, etwa nach dem Einrichten in einem anderen Fenster. */
  statusChanged: event('setup.status-changed', setupStatus, { role: 'state' })
}
