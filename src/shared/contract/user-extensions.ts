/**
 * Vertrag der Nutzer-Erweiterungen für das Fenster (erweiterungen/10, 11, Q16, Q7): Was der Lader an beiden Orten fand,
 * mit Zustand als Wort (bereit, nicht vertraut mit „neu“ oder „geändert“, fehlgeschlagen mit Grund). Das Manifest
 * kommt als Daten; die Oberfläche liest es wieder mit `readManifest`, wie alles Fremde. Dazu der Inhalts-Hash, nach dem
 * die Vertrauensfrage fragt, und für vertraute aus dem Ordner die Kennung der Umgebung in ihren Adressen.
 *
 * Vertrauen und Zurücknehmen gelten dem Ordner des Fensters oder, mit `user` im Namen, den Nutzerdaten des Profils, also
 * jedem Fenster (erweiterungen/97, E227); nur ein Fenster darf sie rufen (`clients`), nie eine
 * Erweiterung. Vertraut wird genau den Hashes, die die Frage zeigte: Was sich seitdem änderte, fragt erneut.
 *
 * Dazu der Erweiterungs-Host-Prozess (erweiterungen/12): Aufrufe des eigenen Vertrags `ext.<id>.*` vom Renderer-Teil
 * (`call`, der Kern reicht sie an den Host), der abgesicherte Start (`mode`, `restart`, Zustand `safe-mode`) und die
 * leise Meldung, wenn der Kern eine Erweiterung mit Grund abschaltet (`disabled`).
 */
import * as v from 'valibot'
import { PLUGIN_LIFECYCLE } from '../plugins/lifecycle'
import { CLI_NAME } from '../plugins/define'
import { FAILURE_REASONS } from '../plugins/failure'
import { HASH } from '../extension-api/trust'
import { callAnswer, instanceKey, statusWord } from './extension-host'
import { event, none, nothing, request } from './define'

const loadState = v.variant('kind', [
  v.object({ kind: v.literal('ready') }),
  v.object({ kind: v.literal('untrusted'), change: v.optional(v.picklist(['new', 'changed'])) }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(FAILURE_REASONS) }),
  // Abgesicherter Start (Q23): Von Nutzern läuft nichts.
  v.object({ kind: v.literal('safe-mode') })
])

const hash = v.pipe(v.string(), v.regex(HASH))
/** Hashes je `id` einer Erweiterung. */
const hashes = v.record(v.pipe(v.string(), v.regex(CLI_NAME), v.maxLength(200)), hash)

const lifecycle = v.picklist(PLUGIN_LIFECYCLE)

const userExtension = v.object({
  id: v.pipe(v.string(), v.maxLength(200)),
  place: v.picklist(['user', 'folder']),
  state: loadState,
  manifest: v.optional(v.unknown()),
  hash: v.optional(hash),
  scope: v.optional(v.pipe(v.string(), v.regex(/^[a-z0-9]+$/))),
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13): lädt ohne Vertrauensfrage, mit „Neu laden“. */
  development: v.optional(v.literal(true)),
  /** Das Statuswort ihres Haupt-Teils, wenn er eins setzte (erweiterungen/28). */
  status: v.optional(statusWord),
  lifecycle: v.optional(lifecycle)
})

/** Gespeichert, oder warum nicht: kein Ordner im Fenster, Schreiben gescheitert. */
const saved = v.union([v.object({ saved: v.literal(true) }), v.object({ reason: v.picklist(['no-folder', 'failed']) })])
/** Zurückgenommen, oder warum nicht; `canceled`: Der Nutzer brach die Frage nach Ungespeichertem ab. */
const revoked = v.union([
  v.object({ saved: v.literal(true) }),
  v.object({ reason: v.picklist(['no-folder', 'failed', 'canceled']) })
])
/** Für die Nutzerdaten braucht es keinen Ordner im Fenster (erweiterungen/97). */
const savedUser = v.union([v.object({ saved: v.literal(true) }), v.object({ reason: v.literal('failed') })])
const revokedUser = v.union([
  v.object({ saved: v.literal(true) }),
  v.object({ reason: v.picklist(['failed', 'canceled']) })
])

export const userExtensions = {
  /** Liest die Nutzerdaten und den Ordner dieses Fensters neu (Q16); Code der Erweiterungen läuft dafür nicht. */
  list: request('user-extensions.list', { in: none, out: v.array(userExtension), reads: true }),
  /**
   * Vertraut dem Ordner des Fensters mit den Hashes der Frage (Q7, erweiterungen/11). Während dessen Seiten nach einem
   * Entzug neu laden, `failed`.
   */
  trust: request('user-extensions.trust', {
    in: v.object({ hashes }),
    out: saved
  }),
  /**
   * Nimmt das Vertrauen für den Ordner des Fensters zurück (erweiterungen/96, E272): fragt vorher nach
   * Ungespeichertem, speichert den Entzug und lädt dann jedes Fenster des Ordners neu. Mit einem Grund lädt nichts neu,
   * und das Vertrauen gilt weiter.
   */
  revokeTrust: request('user-extensions.revoke-trust', { in: none, out: revoked }),
  /**
   * Vertraut den Erweiterungen der Nutzerdaten mit den Hashes der Frage, für jede Umgebung und ohne Fenster
   * (erweiterungen/97, E227). Während Seiten nach einem Entzug neu laden, `failed`.
   */
  trustUser: request('user-extensions.trust-user', { in: v.object({ hashes }), out: savedUser }),
  /** Nimmt dieses Vertrauen zurück, wie `revokeTrust`, aber mit jedem Fenster (erweiterungen/97). */
  revokeUserTrust: request('user-extensions.revoke-user-trust', { in: none, out: revokedUser }),
  /**
   * Darf dieses Fenster nach diesen Erweiterungen der Nutzerdaten fragen? Je Inhalt sagt der Hauptprozess einmal je Lauf
   * ja, damit nicht jedes Fenster dasselbe fragt; nach einem Entzug nein (E297). „Vertrauen…“ fragt ohne ihn.
   */
  claimUserQuestion: request('user-extensions.claim-user-question', { in: v.object({ hashes }), out: v.boolean() }),
  /** Die Hashes der Nutzerdaten, denen ein Fenster gerade vertraute; wer sie als „nicht vertraut“ zeigt, liest neu. */
  userTrusted: event('user-extensions.user-trusted', hashes, { role: 'state' }),
  /**
   * Lud dieses Fenster gerade neu, weil sein Ordner das Vertrauen verlor (E297)? Dann fragt es nicht gleich wieder. Gilt
   * einmal; beim nächsten Öffnen des Ordners kommt die Vertrauensfrage wie sonst.
   */
  justRevoked: request('user-extensions.just-revoked', { in: none, out: v.boolean() }),
  /**
   * Lädt das fragende Fenster neu, damit geladener Code abgeschalteter Erweiterungen endet (E273); fragt vorher nach
   * Ungespeichertem.
   */
  reloadWindow: request('user-extensions.reload-window', {
    in: none,
    out: v.union([v.object({ reloaded: v.literal(true) }), v.object({ reason: v.literal('canceled') })])
  }),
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
  /** Fortschritt des Haupt-Teils im eigenen Geltungsbereich. */
  lifecycle: event('user-extensions.lifecycle', v.object({ key: instanceKey, lifecycle }), { role: 'state' }),
  /**
   * Das Statuswort des Haupt-Teils einer Instanz (erweiterungen/28), `null`: keins mehr (gesetzt weg, Instanz zu Ende).
   * Das Fenster nimmt nur das Wort der eigenen Instanz.
   */
  status: event('user-extensions.status', v.object({ key: instanceKey, word: v.nullable(statusWord) }), {
    role: 'state'
  })
}
