/**
 * `pull-request-sessions` (Haupt, ein Anbieter, remote-control/13): welche Sessions zu einem Pull Request gehören, in
 * welchem Worktree er liegt, und eine neue mit ihm verknüpfen. Getrennt von `pull-request-view`: Dort schreibt nichts,
 * und was von dort kommt, geht ans Handy; der Pfad hier bleibt auf dem Rechner.
 */
import * as v from 'valibot'
import { MAX_PATH } from '../contract/values'
import { defineCapability, method } from './define'

const root = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))
const pull = { root, id: v.string() }

export const pullRequestSessions = defineCapability({
  name: 'pull-request-sessions',
  rule: 'one',
  main: {
    methods: {
      /**
       * Der Stand jetzt, nur für offene Pull Requests. `worktree`: wo der Branch des Pull Requests gerade ausgecheckt
       * ist, `branch`: wie er auf GitHub heißt, `fork`: dort in einem Fork. `conflict`: Seine Angaben auf dem Rechner widersprechen sich.
       */
      place: method({
        input: v.object(pull),
        output: v.object({
          worktree: v.nullable(v.string()),
          branch: v.nullable(v.string()),
          fork: v.optional(v.literal(true)),
          sessions: v.array(v.string())
        }),
        reasons: ['busy', 'missing', 'conflict'],
        sync: false
      }),
      /** Alle offenen auf einmal, für die Zeile jeder Session; was sich nicht zuordnen lässt, fehlt. */
      places: method({
        input: v.object({ root }),
        output: v.array(v.object({ id: v.string(), worktree: v.nullable(v.string()), sessions: v.array(v.string()) })),
        reasons: ['busy'],
        sync: false
      }),
      /** Verknüpft eine Session wie der Rechner beim Start aus einem Pull Request; doppelt schadet nicht. */
      link: method({
        input: v.object({ ...pull, session: v.string() }),
        output: v.literal(true),
        reasons: ['busy', 'missing', 'uncertain'],
        sync: false,
        writes: { maybe: 'uncertain' }
      })
    }
  }
})
