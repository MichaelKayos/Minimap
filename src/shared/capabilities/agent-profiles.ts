/**
 * `agent-profiles` (Haupt, ein Anbieter, remote-control/81): die Agenten eines Projekts lesen, anlegen, ändern und für
 * ihre Arbeit freigeben. Getrennt von `inbox-chats`: Hier entscheidet sich, was ein Agent darf.
 */
import * as v from 'valibot'
import { agentGlance, agentRefusals, agentReview, agentTemplate } from '../agent-editing'
import { profileFieldsSchema, profileWriteSchema } from '../agent-inbox/profile-edit'
import { profileIdSchema } from '../agent-profiles/model'
import { MAX_PATH } from '../contract/values'
import { defineCapability, method } from './define'

const root = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))

export const agentProfiles = defineCapability({
  name: 'agent-profiles',
  rule: 'one',
  main: {
    methods: {
      list: method({
        input: v.object({ root }),
        output: v.object({
          /** Die Kennung der Inbox: Alle Worktrees eines Projekts teilen sich ihre Agenten. */
          inbox: v.string(),
          agents: v.array(agentGlance),
          /** Dateien, die sich nicht als Agent lesen lassen. */
          broken: v.array(v.string()),
          templates: v.array(agentTemplate)
        }),
        reasons: [],
        sync: false
      }),
      read: method({
        input: v.object({ root, id: profileIdSchema }),
        output: v.object({
          /** Bindet eine Änderung an diesen Stand der Datei. */
          version: v.string(),
          fields: profileFieldsSchema,
          review: v.exactOptional(agentReview)
        }),
        reasons: agentRefusals,
        sync: false
      }),
      /** Mit `confirm` in der Antwort ist nichts geschrieben: Die Rechte werden weiter, das braucht `confirmed`. */
      save: method({
        input: v.object({ root, write: profileWriteSchema, confirmed: v.boolean() }),
        output: v.union([v.object({ id: profileIdSchema }), v.object({ confirm: v.literal(true) })]),
        reasons: agentRefusals,
        sync: false,
        writes: { maybe: 'uncertain' }
      }),
      /** Gibt genau die Fassung `token` frei. */
      approve: method({
        input: v.object({ root, id: profileIdSchema, token: v.string() }),
        output: v.literal(true),
        reasons: agentRefusals,
        sync: false,
        writes: { maybe: 'uncertain' }
      })
    }
  }
})
