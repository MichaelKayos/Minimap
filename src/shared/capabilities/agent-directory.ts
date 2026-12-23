/**
 * `agent-directory` (Renderer, ein Anbieter; vorher `agentProfiles` der Renderer-Teile und `defaultAgents` der Inbox,
 * erweiterungen/26): die Agenten, die ein Workflow als Schritt wählt, und die Vorgaben, die „Neue Session“ und das
 * native Team als Rolle anbieten. Die Profile selbst gehören dem Kern (`../agent-profiles/`); die Fähigkeit liefert
 * nur ihre Auswahl. Ohne Anbieter wählt ein Workflow keinen Agenten, und die Rollenwahl nimmt die Rückfall-Vorgaben
 * des Kerns (`../agent-profiles/default-agents.ts`).
 *
 * Synchron: Leser rufen sie reaktiv in ihrer Rechnung.
 */
import * as v from 'valibot'
import { agentProfileSchema } from '../agent-profiles/model'
import { defineCapability, method } from './define'

const label = (length: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(length))

/** Eine Vorgabe der Rollenwahl: Titel, Kurztext und Anweisung, in der Sprache, in der der Text steht (Q19). */
const agentDefaultSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[A-Za-z][\w-]{0,63}$/)),
  title: label(200),
  summary: label(500),
  instructions: label(8_000),
  lang: v.optional(v.picklist(['de', 'en']))
})

export type AgentDefault = v.InferOutput<typeof agentDefaultSchema>

export const agentDirectory = defineCapability({
  name: 'agent-directory',
  rule: 'one',
  renderer: {
    methods: {
      /** Die Agenten, die ein Workflow als Schritt wählt (Inspektor). */
      profiles: method({
        input: v.undefined(),
        output: v.pipe(v.array(agentProfileSchema), v.maxLength(1_000)),
        reasons: [],
        sync: true
      }),
      /** Die Vorgaben in „Neue Session“ und im nativen Team, Texte in der Sprache des Fensters. */
      defaults: method({
        input: v.undefined(),
        output: v.pipe(v.array(agentDefaultSchema), v.maxLength(100)),
        reasons: [],
        sync: true
      })
    }
  }
})
