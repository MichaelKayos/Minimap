/**
 * `pull-request-source` (Haupt, ein Anbieter, nur Kern; ADR 0058, azure-devops/06): Pull Requests einer Plattform, die
 * eine Erweiterung anbindet. Der PR-Dienst nennt nur den Ordner; Verbindung und Repository ermittelt der Anbieter selbst
 * und prüft beide, bevor ein Aufruf hinausgeht. Nur `interact`, `publish` und `merge` ändern etwas beim Dienst.
 *
 * - `list`: offene und zuletzt abgeschlossene PRs des Repositorys aus `origin`; `numbers` sind gekoppelte, die er
 *   einzeln nachliest, wenn sie darin fehlen. `login` ist `null`, wenn das Konto nicht zu ermitteln ist.
 * - `inspect`: ein PR mit voller Beschreibung, Spitze des Ziel-Branches und Threads; `discussion` nur, wenn das Konto
 *   bekannt ist.
 * - `pair`: prüft, dass der PR zu diesen Branches und Commits gehört, und nennt ihn (azure-devops/10).
 * - `interact`: kommentieren sowie Beschreibung holen (`pull`) und senden (`push`). Bei jedem Grund außer `maybe-written`
 *   ist nichts geschrieben.
 * - `account`: das angemeldete Konto, wie die Rückfrage es nennt, mit seiner Kennung (azure-devops/11).
 * - `publish`: legt einen Entwurf an und nennt ihn; ein eigener Entwurf aus einem Versuch ohne Antwort gilt als dieser.
 * - `merge`: antwortet erst mit einem Wert, wenn der Dienst den PR als abgeschlossen nennt; dauert das, mit
 *   `merge-pending`.
 * - `cancel`: beendet den Aufruf, den der Aufrufer `call` genannt hat.
 */
import * as v from 'valibot'
import { MAX_PATH } from '../contract/values'
import { platformCheckSchema } from '../pr-checks'
import { prDiscussionSchema, type PrInteraction, type PrMerging, type PrPairing, type PrPublishing } from '../pr-remote'
import { prInteractionReasons, prMergeReasons, prSourceReasons } from '../pr-source'
import { prMessageSchema, type PullRequest } from '../pull-requests'
import { isRecord } from '../util/as-object'
import { defineCapability, method } from './define'

const environment = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))
const call = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

/** Nur der Typ: Der Katalog liegt im Einstieg des Renderers, und der Anbieter ist immer der Kern im selben Prozess. */
const pullRequest = v.custom<PullRequest>(isRecord)

const pairing = v.custom<PrPairing>(isRecord)
const interaction = v.custom<PrInteraction>(isRecord)
const publishing = v.custom<PrPublishing>(isRecord)
const merging = v.custom<PrMerging>(isRecord)

const details = v.object({
  pr: pullRequest,
  /** Spitze des Ziel-Branches beim Dienst; bei einem abgeschlossenen PR die beim Abschluss. */
  base: v.string(),
  messages: v.array(prMessageSchema),
  login: v.nullable(v.string()),
  discussion: v.exactOptional(prDiscussionSchema),
  /** `complete`: Alle Antworten kamen vollständig; sonst ist unbekannt, ob die Checks bestanden sind. */
  checks: v.object({ items: v.array(platformCheckSchema), complete: v.boolean() })
})
export type PrSourceDetails = v.InferOutput<typeof details>

export const pullRequestSource = defineCapability({
  name: 'pull-request-source',
  rule: 'one',
  main: {
    methods: {
      list: method({
        input: v.object({ environment, call, numbers: v.array(number) }),
        output: v.object({ items: v.array(pullRequest), login: v.nullable(v.string()) }),
        reasons: prSourceReasons,
        sync: false
      }),
      inspect: method({
        input: v.object({ environment, call, number }),
        output: details,
        reasons: prSourceReasons,
        sync: false
      }),
      pair: method({
        input: v.object({ environment, call, request: pairing, branch: v.string(), base: v.string() }),
        output: pullRequest,
        reasons: prInteractionReasons,
        sync: false
      }),
      interact: method({
        input: v.object({ environment, call, request: interaction }),
        output: v.null(),
        reasons: prInteractionReasons,
        sync: false,
        writes: { maybe: 'maybe-written' }
      }),
      account: method({
        input: v.object({ environment, call }),
        output: v.object({ login: v.string(), account: v.string() }),
        reasons: prSourceReasons,
        sync: false
      }),
      publish: method({
        input: v.object({ environment, call, request: publishing }),
        output: pullRequest,
        reasons: prMergeReasons,
        sync: false,
        writes: { maybe: 'maybe-written' }
      }),
      merge: method({
        input: v.object({ environment, call, request: merging }),
        output: v.null(),
        reasons: prMergeReasons,
        sync: false,
        writes: { maybe: 'maybe-written' }
      }),
      cancel: method({ input: v.object({ call }), output: v.undefined(), reasons: [], sync: false })
    }
  }
})
