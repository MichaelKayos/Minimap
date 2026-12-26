/**
 * `pull-request-handover` (Haupt, ein Anbieter, remote-control/23): einen Draft-PR dem Autopiloten übergeben, das
 * zurücknehmen oder nach einer Frage weiterarbeiten lassen. Getrennt von `pull-request-view`: Dort schreibt nichts, hier beginnt danach auf irgendeinem Rechner
 * Arbeit ohne Aufsicht.
 */
import * as v from 'valibot'
import { MAX_PATH } from '../contract/values'
import { handoverMoves, handovers, handoverRefusals } from '../pull-request-handover'
import { defineCapability, method } from './define'

const root = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))

export const pullRequestHandover = defineCapability({
  name: 'pull-request-handover',
  rule: 'one',
  main: {
    methods: {
      /** Zurücknehmen geht, solange kein Rechner angefangen hat. */
      hand: method({
        input: v.object({ root, id: v.string(), move: v.picklist(handoverMoves) }),
        output: v.literal(true),
        reasons: handoverRefusals,
        sync: false,
        writes: { maybe: 'uncertain' }
      }),
      /**
       * Wie weit der Autopilot ist, frisch von GitHub; `null`, wenn er den Pull Request nicht hat. `question` ist leer, wenn
       * er nicht wartet oder im Ticket keine Frage steht, etwa nach der Zeitgrenze.
       */
      asked: method({
        input: v.object({ root, id: v.string() }),
        output: v.object({
          handover: v.nullable(v.picklist(handovers)),
          question: v.string(),
          title: v.string(),
          number: v.number(),
          branch: v.string()
        }),
        reasons: handoverRefusals,
        sync: false
      })
    }
  }
})
