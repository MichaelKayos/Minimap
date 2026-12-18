/**
 * Vertrag der Nutzer-Erweiterungen für das Fenster (erweiterungen/10, 11, Q16, Q7): Was der Lader an beiden Orten fand,
 * mit Zustand als Wort (bereit, nicht vertraut mit „neu“ oder „geändert“, fehlgeschlagen mit Grund). Das Manifest
 * kommt als Daten; die Oberfläche liest es wieder mit `readManifest`, wie alles Fremde. Aus dem Ordner dazu der
 * Inhalts-Hash, nach dem die Vertrauensfrage fragt, und für vertraute die Kennung der Umgebung in ihren Adressen.
 *
 * Vertrauen und Zurücknehmen gelten dem Ordner des Fensters; nur ein Fenster darf sie rufen (`clients`), nie eine
 * Erweiterung. Vertraut wird genau den Hashes, die die Frage zeigte: Was sich seitdem änderte, fragt erneut.
 *
 * Dazu der Erweiterungs-Host-Prozess (erweiterungen/12): Aufrufe des eigenen Vertrags `ext.<id>.*` vom Renderer-Teil
 * (`call`, der Kern reicht sie an den Host), der abgesicherte Start (`mode`, `restart`, Zustand `safe-mode`) und die
 * leise Meldung, wenn der Kern eine Erweiterung mit Grund abschaltet (`disabled`).
 */
import * as v from 'valibot'
import { CLI_NAME } from '../plugins/define'
import { FAILURE_REASONS } from '../plugins/failure'
import { HASH } from '../extension-api/trust'
import { callAnswer } from './extension-host'
import { event, none, nothing, request } from './define'

const loadState = v.variant('kind', [
  v.object({ kind: v.literal('ready') }),
  v.object({ kind: v.literal('untrusted'), change: v.optional(v.picklist(['new', 'changed'])) }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(FAILURE_REASONS) }),
  // Abgesicherter Start (Q23): Von Nutzern läuft nichts.
  v.object({ kind: v.literal('safe-mode') })
])

const hash = v.pipe(v.string(), v.regex(HASH))

const userExtension = v.object({
  id: v.pipe(v.string(), v.maxLength(200)),
  place: v.picklist(['user', 'folder']),
  state: loadState,
  manifest: v.optional(v.unknown()),
  hash: v.optional(hash),
  scope: v.optional(v.pipe(v.string(), v.regex(/^[a-z0-9]+$/))),
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13): lädt ohne Vertrauensfrage, mit „Neu laden“. */
  development: v.optional(v.literal(true))
})

/** Gespeichert, oder warum nicht: kein Ordner im Fenster, Schreiben gescheitert. */
const saved = v.union([v.object({ saved: v.literal(true) }), v.object({ reason: v.picklist(['no-folder', 'failed']) })])

export const userExtensions = {
  /** Liest die Nutzerdaten und den Ordner dieses Fensters neu (Q16); Code der Erweiterungen läuft dafür nicht. */
  list: request('user-extensions.list', { in: none, out: v.array(userExtension), reads: true }),
  /** Vertraut dem Ordner des Fensters mit den Hashes der Frage (Q7, erweiterungen/11). */
  trust: request('user-extensions.trust', {
    in: v.object({ hashes: v.record(v.pipe(v.string(), v.regex(CLI_NAME), v.maxLength(200)), hash) }),
    out: saved
  }),
  /** Nimmt das Vertrauen für den Ordner des Fensters zurück; dessen Erweiterungen hören auf. */
  revokeTrust: request('user-extensions.revoke-trust', { in: none, out: saved }),
  /** Ruft den Haupt-Teil einer Erweiterung über ihren Vertrag `ext.<id>.<name>` (Q20); die Schemas prüfen beide Enden. */
  call: request('user-extensions.call', {
    in: v.object({
      channel: v.pipe(v.string(), v.maxLength(140), v.regex(/^ext\.[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)),
      input: v.unknown()
    }),
    out: callAnswer
  }),
  /** Ob die App im abgesicherten Start läuft (Q23): ohne Erweiterungen von Nutzern; ob das Fenster es einmal sagt. */
  mode: request('user-extensions.mode', {
    in: none,
    // `announce` nur bei der ersten Frage des Laufs: Der Hinweis auf den abgesicherten Start kommt einmal.
    out: v.object({ safeMode: v.boolean(), announce: v.boolean() })
  }),
  /** Startet die App neu, mit oder ohne Erweiterungen von Nutzern; über den Ablauf zum Beenden (Rückfrage). */
  restart: request('user-extensions.restart', { in: v.object({ safeMode: v.boolean() }), out: nothing }),
  /**
   * Eine Erweiterung im Entwicklungsordner wurde neu geladen, über das Werkzeug `reload_extension` (erweiterungen/13):
   * Jedes Fenster liest die Liste neu und lädt ihr Renderer-Bündel beim nächsten Gebrauch frisch.
   */
  reloaded: event('user-extensions.reloaded', v.object({ id: v.pipe(v.string(), v.maxLength(200)) })),
  /**
   * Der Kern hat eine Instanz mit Grund abgeschaltet (Absturz, lädt nicht); das Fenster meldet es leise, wenn es
   * diese Instanz zeigt (`key`: `<id>` oder `<id>.<scope>`, `instanceKeyOf`).
   */
  disabled: event(
    'user-extensions.disabled',
    v.object({
      id: v.pipe(v.string(), v.maxLength(200)),
      key: v.pipe(v.string(), v.maxLength(200)),
      reason: v.picklist(FAILURE_REASONS)
    })
  )
}
