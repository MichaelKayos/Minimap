/**
 * `message-delivery` (Haupt, ein Anbieter; vorher der Beitrag `agentDelivery`, erweiterungen/18 und 26): stellt eine
 * Nachricht des Workflows einem Menschen zu (Dienst `message`, etwa an `human:local`). Ohne Anbieter, oder wenn er
 * `unavailable` antwortet, lehnt der Workflow die Nachricht ab, wie ohne Inbox. `uncertain`: vielleicht geschrieben,
 * vielleicht nicht; der Workflow meldet dann `unknown`.
 *
 * Nutzer-Erweiterungen bieten sie aus ihrem Haupt-Teil über den Erweiterungs-Host an (erweiterungen/35). `deliver`
 * schreibt: Endet der Aufruf nach dem Senden an den Host ohne Antwort, gilt `uncertain`.
 */
import * as v from 'valibot'
import { MAX_PATH, MAX_PROMPT } from '../contract/values'
import { defineCapability, method } from './define'

export const messageDelivery = defineCapability({
  name: 'message-delivery',
  rule: 'one',
  main: {
    methods: {
      deliver: method({
        input: v.object({
          environment: v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath')),
          text: v.pipe(v.string(), v.maxLength(MAX_PROMPT)),
          target: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
        }),
        output: v.object({ threadId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)) }),
        reasons: ['uncertain'],
        sync: false,
        writes: { maybe: 'uncertain' }
      })
    }
  }
})
