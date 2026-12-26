/**
 * Der Verlauf einer Session, wie ihn `sessions.history` und die Inbox (Verlauf eines Zugs) liefern. Eigene Datei,
 * damit der Vertrag der Inbox ihn liest, ohne `./sessions` und damit das Register der Befehle zu laden: Das Register
 * liest die Liste der Erweiterungen, die Inbox steht darin (erweiterungen/08, sonst ein Kreis beim Laden).
 */
import * as v from 'valibot'
import type { HistoryEntry } from '../session'
import { schemaOf } from './define'

export const sessionHistorySchema = schemaOf<HistoryEntry[]>()(
  v.array(
    v.variant('kind', [
      v.object({
        kind: v.literal('message'),
        role: v.picklist(['user', 'assistant']),
        text: v.string(),
        images: v.optional(v.number()),
        files: v.optional(v.array(v.string()))
      }),
      v.object({
        kind: v.literal('tool'),
        name: v.string(),
        subagent: v.boolean(),
        target: v.optional(v.string()),
        questions: v.optional(
          v.array(
            v.object({
              question: v.string(),
              options: v.array(v.object({ label: v.string(), description: v.optional(v.string()) }))
            })
          )
        )
      })
    ])
  )
)
