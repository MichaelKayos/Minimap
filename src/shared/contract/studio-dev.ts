/**
 * Vertrag für den Dev-Browser aus der Session (agent-driven-interactions/61): Der Hauptprozess bittet das Fenster
 * der Umgebung, den registrierten Prototyp einer Bindung zu zeigen (`show`), das Fenster meldet, ob es ging
 * (`shown`). Ein offener Entwurf im Studio verdrängt nichts: Dann zeigt das Fenster nichts und meldet `draft-open`.
 * `target` ist der Einstieg des Nutzers aus Terminal und Interaktionsrahmen: dasselbe Ziel aus dem Register, dazu
 * `via`: ob der Agent der Session das Werkzeug „studio“ hat (sonst der Grund).
 *
 * Neue Fassungen (agent-driven-interactions/63): `version` nennt dem Fenster des Prüftabs die neue geprüfte Fassung
 * eines Prototyps; die Nutzeransicht lädt erst mit `adopt`, nach Bestätigung, und nur, wenn die Fassung noch die
 * geprüfte ist (sonst `changed`). `released`: Die Bindung endete, das Fenster hält die Nutzeransicht nicht mehr.
 */
import * as v from 'valibot'
import { DEV_TARGET_REASONS } from '../studio/dev-browser'
import { DEV_ADOPT_REASONS } from '../studio/dev-feedback'
import { FILE_WAY_REASONS } from '../studio/handoff'
import { isStudioId } from '../studio/ids'
import { prototypeSourceSchema } from '../studio/source'
import { event, nothing, request } from './define'
import { sessionId } from './values'

const view = v.pipe(v.string(), v.regex(/^dv-\d{1,9}$/))
const prototypeId = v.pipe(
  v.string(),
  v.check((value) => isStudioId('pr', value))
)

/** Was das Fenster auf `show` meldet. */
export const DEV_SHOWN = ['shown', 'draft-open', 'failed'] as const

export const studioDev = {
  show: event('studio-dev.show', v.object({ view, prototypeId, source: prototypeSourceSchema }), { role: 'command' }),
  shown: request('studio-dev.shown', { in: v.object({ view, outcome: v.picklist(DEV_SHOWN) }), out: nothing }),
  target: request('studio-dev.target', {
    in: v.object({ session: sessionId }),
    out: v.union([
      v.object({
        prototypeId,
        source: prototypeSourceSchema,
        via: v.variant('kind', [
          v.object({ kind: v.literal('tool') }),
          v.object({ kind: v.literal('file'), reason: v.picklist(FILE_WAY_REASONS) })
        ])
      }),
      v.object({ reason: v.picklist(DEV_TARGET_REASONS) })
    ]),
    reads: true
  }),
  version: event('studio-dev.version', v.object({ prototypeId, version: v.pipe(v.number(), v.safeInteger()) }), {
    role: 'state'
  }),
  released: event('studio-dev.released', v.object({ view, prototypeId }), { role: 'command' }),
  adopt: request('studio-dev.adopt', {
    in: v.object({ prototypeId, version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }),
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(DEV_ADOPT_REASONS) })])
  })
}
