/** Die Session-Vorlagen im Bereich Workflow (`workflow.ts`, session-templates/03): Eingaben und Ergebnisse. */
import * as v from 'valibot'
import { agentProviderIdSchema } from '../agent-provider'
import { sessionModelSchema } from '../new-session'
import { templateAgent } from '../workflow/template-agent'
import {
  isTemplateId,
  MAX_TEMPLATE_DESCRIPTION,
  MAX_TEMPLATE_ID,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_PROMPT,
  templateEntries,
  templateOrigins,
  type SeedEntry,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateLists,
  type TemplateWriteResult
} from '../workflow/templates'
import { schemaOf } from './define'
import { fileProblemFields } from './values'
import { columnId, failed, text } from './workflow-values'

/** Eine Session-Vorlage: ID (Dateiname), Ort und Inhalt (session-templates/03). */
export const templateId = v.pipe(v.string(), v.maxLength(MAX_TEMPLATE_ID), v.check(isTemplateId))
export const templateOrigin = v.picklist(['repo', 'local'])
const templateEntryList = v.pipe(v.array(v.picklist(templateEntries)), v.maxLength(templateEntries.length))
export const templateContent = schemaOf<TemplateContent>()(
  v.object({
    name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_TEMPLATE_NAME)),
    description: text(MAX_TEMPLATE_DESCRIPTION),
    entries: templateEntryList,
    defaults: templateEntryList,
    /** Fehlt: `sessionTarget` der Konfiguration; `''`: Das Ticket bleibt stehen. */
    target: v.optional(columnId),
    provider: v.optional(agentProviderIdSchema),
    model: v.optional(sessionModelSchema),
    agent: v.optional(templateAgent),
    prompt: text(MAX_TEMPLATE_PROMPT)
  })
)

/** Eine Session-Vorlage, wie die Listen sie tragen; auch für den Start über die API v1 (erweiterungen/09). */
export const sessionTemplate = schemaOf<SessionTemplate>()(
  v.object({
    id: v.string(),
    origin: v.picklist(templateOrigins),
    name: v.string(),
    description: v.string(),
    entries: v.array(v.picklist(templateEntries)),
    defaults: v.array(v.picklist(templateEntries)),
    target: v.optional(v.string()),
    provider: v.optional(agentProviderIdSchema),
    model: v.optional(sessionModelSchema),
    agent: v.optional(templateAgent),
    prompt: v.string(),
    hash: v.optional(v.string())
  })
)

export const templateLists = schemaOf<TemplateLists>()(
  v.object({
    repo: v.array(sessionTemplate),
    local: v.array(sessionTemplate),
    invalid: v.array(v.object({ origin: templateOrigin, file: v.string() }))
  })
)

export const templateWriteResult = schemaOf<TemplateWriteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), template: sessionTemplate }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('exists') }),
    v.object({ kind: v.literal('refused') }),
    failed
  ])
)

export const templateDeleteResult = schemaOf<TemplateDeleteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('deleted') }),
    v.object({ kind: v.literal('missing') }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('refused') }),
    failed
  ])
)

export const seedEntries = schemaOf<SeedEntry[]>()(
  v.array(
    v.object({
      id: v.string(),
      action: v.picklist(['create', 'skip']),
      reason: v.exactOptional(v.picklist(['exists', 'refused', 'failed'])),
      problem: v.exactOptional(v.object(fileProblemFields))
    })
  )
)
