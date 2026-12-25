/**
 * Vertrag der CLI-Aufrufe (cli-aufrufe/08, ADR 0045): die Vorschau eines Wegs mit seinen Abweichungen, Ändern und
 * Zurücksetzen je Wert, je Teil, je Weg und je Anbieter; dazu die Abbildung der Profile (cli-aufrufe/29) mit Ändern und
 * Zurücksetzen je Wert, je Profil und aller Profile eines Wegs. Nur ein Fenster darf sie rufen (ohne `clients`): Sonst könnte ein
 * Agent mit „Steuern“, eine Erweiterung oder die CLI `minimap` seine eigene Isolation lockern. Das gewählte Programm je
 * Anbieter liest und setzt `program` (cli-aufrufe/07, 10); den Pfad liefert nur der Dateidialog des Fensters.
 *
 * Geheime Zusatzvariablen (Q22): Das Fenster bekommt ihren Wert nie, nur ob er gesetzt ist (`set`); beim Speichern
 * behält eine Zeile mit `keep` den gespeicherten Wert der so benannten Variable, eine mit `value` ersetzt ihn.
 */
import * as v from 'valibot'
import { CLI_CALL_PATHS } from '../cli-calls/catalog'
import { PROGRAM_PROVIDERS } from '../cli-calls/overrides'
import { PROFILE_CONSEQUENCES } from '../cli-calls/profile-loosening'
import { CLI_PROVIDERS, type CliProviderId } from '../cli-calls/providers'
import { SAFE_MODE_STATES } from '../cli-calls/safe-mode'
import { CLI_CALL_REASONS, PROFILE_IDS } from '../cli-calls/types'
import { event, none, request } from './define'

const MAX_ITEMS = 64
const MAX_TEXT = 8192

const pathId = v.picklist(CLI_CALL_PATHS.map((path) => path.id))
const profileId = v.picklist(PROFILE_IDS)
const provider = v.picklist(Object.keys(CLI_PROVIDERS) as CliProviderId[])
const programProvider = v.picklist(PROGRAM_PROVIDERS)
const text = v.pipe(v.string(), v.maxLength(MAX_TEXT))
const words = v.pipe(v.array(text), v.maxLength(MAX_ITEMS))
const callValue = v.union([
  v.literal('present'),
  v.literal('absent'),
  v.object({ value: text }),
  v.object({ value: words })
])
const variableName = v.pipe(v.string(), v.maxLength(256))
const variable = v.object({ name: variableName, value: text, secret: v.optional(v.literal(true)) })
/** Eine geheime Zusatzvariable, deren gespeicherter Wert bleibt: `keep` nennt sie mit ihrem bisherigen Namen. */
const keptVariable = v.object({ name: variableName, secret: v.literal(true), keep: variableName })
const variables = v.pipe(v.array(v.union([variable, keptVariable])), v.maxLength(MAX_ITEMS))
/** Eine gespeicherte Zusatzvariable, wie das Fenster sie sieht: geheime ohne Wert. */
const shownVariable = v.union([
  v.strictObject({ name: v.string(), value: v.string() }),
  v.strictObject({ name: v.string(), secret: v.literal(true), set: v.boolean() })
])

/** Die gespeicherten Abweichungen eines Wegs, wie `PathOverrides`; `profiles` je Profil (`<profil>+shell`, Q42) und Eintrag. */
const overrides = v.object({
  entries: v.optional(v.record(v.string(), callValue)),
  extra: v.optional(v.array(v.string())),
  env: v.optional(v.array(shownVariable)),
  profiles: v.optional(v.record(v.string(), v.record(v.string(), callValue)))
})

/** Ein Wert der Abbildung: Wert oder Quelle („Nutzerregeln“). */
const mapped = v.union([callValue, v.object({ source: v.literal('user-rules') })])

/** Die Abbildung der Profile, wie `ProfilePreview` (`shared/cli-calls/profile-preview.ts`). */
const profiles = v.array(
  v.object({
    profile: profileId,
    warns: v.boolean(),
    locked: v.boolean(),
    from: v.optional(v.string()),
    rows: v.array(
      v.object({
        entry: v.string(),
        label: v.optional(v.string()),
        shell: v.boolean(),
        default: mapped,
        value: mapped,
        state: v.picklist(['default', 'changed', 'locked']),
        loosens: v.optional(v.picklist(PROFILE_CONSEQUENCES))
      })
    )
  })
)

/** Die Vorschau, wie `CallPreview` (`shared/cli-calls/preview.ts`). */
const preview = v.object({
  path: v.string(),
  args: v.array(v.string()),
  env: v.array(v.object({ name: v.string(), value: v.string(), secret: v.boolean(), fixed: v.boolean() })),
  inherits: v.union([v.literal('all'), v.literal('none'), v.array(v.string())]),
  stdin: v.string(),
  rpc: v.optional(v.record(v.string(), v.string())),
  // Zusätze mit einer Variable, die der Weg nicht kennt (cli-aufrufe/35, Q26).
  unavailable: v.optional(
    v.object({ reason: v.picklist(CLI_CALL_REASONS), extra: v.array(v.number()), env: v.array(v.string()) })
  )
})

/** Je Aufruf eines Wegs mit festen Aufrufen (Proben, Befehle der Sessions) seine Vorschau (Q19). */
const calls = v.array(v.object({ call: v.string(), preview }))

const done = v.object({ saved: v.literal(true) })
// `unsaved`: Die Datei ist von einer neueren Fassung oder nicht schreibbar.
const refused = v.object({ reason: v.picklist([...CLI_CALL_REASONS, 'unsaved']) })

const change = v.variant('part', [
  v.object({ part: v.literal('entry'), entry: text, value: callValue }),
  v.object({ part: v.literal('extra'), args: words }),
  v.object({ part: v.literal('env'), variables }),
  // `shell`: die Zeile mit Shell (Q42).
  v.object({
    part: v.literal('profile'),
    profile: profileId,
    entry: text,
    value: callValue,
    shell: v.optional(v.boolean())
  })
])

const reset = v.variant('scope', [
  v.object({ scope: v.literal('entry'), path: pathId, entry: text }),
  v.object({
    scope: v.literal('profile-entry'),
    path: pathId,
    profile: profileId,
    entry: text,
    shell: v.optional(v.boolean())
  }),
  v.object({ scope: v.literal('profile'), path: pathId, profile: profileId }),
  v.object({ scope: v.picklist(['extra', 'env', 'profiles', 'path']), path: pathId }),
  v.object({ scope: v.literal('provider'), provider })
])

export const cliCalls = {
  /**
   * Der Aufruf eines Wegs, wie er beim nächsten Start läuft, mit seinen gespeicherten Abweichungen; mit `profile` der
   * Aufruf dieses Profils. `profiles`: die Abbildung je Profil mit Zustand, Folge und Warnung.
   */
  preview: request('cli-calls.preview', {
    in: v.object({ path: pathId, profile: v.optional(profileId), shell: v.optional(v.boolean()) }),
    out: v.union([
      v.object({
        preview,
        overrides,
        profiles,
        calls: v.optional(calls),
        // Die Kennungen der Vorlagenvariablen, die die Zusätze des Wegs nennen (Q23).
        variables: v.array(v.string()),
        // Je gespeichertem Zusatzargument sein Zustand gegen `--help` der CLI (Q18); nie die Hilfe selbst.
        extraStates: v.optional(v.array(v.nullable(v.picklist(['flag-unknown', 'unchecked']))))
      }),
      v.object({ reason: v.picklist(CLI_CALL_REASONS) })
    ]),
    reads: true
  }),
  /**
   * Das Programm eines Anbieters (cli-aufrufe/07): `read` sucht es (gewählt und geprüft, sonst automatisch), `choose`
   * öffnet den Dateidialog des Fensters, `reset` kehrt zu automatisch zurück. `chosen`: ein Pfad ist gewählt;
   * `version`: die Version des Programms, wenn `--version` sie lesbar nennt (cli-aufrufe/10). `unanswered`: Es lief
   * nicht durch; als Grund, wenn es darum nicht gewählt wurde.
   */
  program: request('cli-calls.program', {
    in: v.object({ provider: programProvider, action: v.picklist(['read', 'choose', 'reset']) }),
    out: v.union([
      v.object({
        file: v.string(),
        chosen: v.boolean(),
        version: v.optional(v.string()),
        unanswered: v.optional(v.literal(true))
      }),
      v.object({
        reason: v.picklist(['program-missing', 'program-incompatible', 'unanswered', 'unsaved', 'canceled']),
        chosen: v.boolean()
      })
    ])
  }),
  /** Der Schalter „abgesicherter Modus“ von Claude über alle seine Wege; `mixed`: nur auf einem Teil an. */
  safeMode: request('cli-calls.safe-mode', {
    in: none,
    out: v.object({ state: v.picklist(SAFE_MODE_STATES) }),
    reads: true
  }),
  /**
   * Ändert einen Teil eines Wegs oder mit `scope: 'safe-mode'` den abgesicherten Modus auf allen seinen Wegen zugleich
   * (cli-aufrufe/55). Ein Wert gleich der Vorgabe setzt zurück.
   */
  setOverride: request('cli-calls.overrides.set', {
    in: v.union([v.object({ path: pathId, change }), v.object({ scope: v.literal('safe-mode'), on: v.boolean() })]),
    out: v.union([done, refused])
  }),
  resetOverride: request('cli-calls.overrides.reset', { in: reset, out: v.union([done, refused]) }),
  /** Abweichungen haben sich geändert (auch aus einem anderen Fenster); sie wirken auf den nächsten Start. */
  changed: event('cli-calls.changed', v.object({ paths: v.array(v.string()) }), { role: 'state' })
}
