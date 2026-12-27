/**
 * Ein Konto (mehrere-konten/02, ADR 0037): ein Anbieterzugang mit eigenem Konfigurationsordner, je Konto eine Instanz.
 * Gespeichert sind nur Kennung, Anbieter, Name, voller Ordnerpfad und die gehashte Kontokennung, nie eine
 * E-Mail-Adresse und nie Anmeldedaten. Lesen und Regeln der Liste: `register.ts`.
 */
import * as v from 'valibot'
import { targets } from '../provider-settings'
import { instanceId } from '../sessions/provider-target'

const accountProvider = v.picklist(['claude'])

/** Ein selbst vergebener Name: ohne Rand, nicht leer, ohne Steuerzeichen. */
export const accountName = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(60), v.regex(/^\P{Cc}+$/u))
/** Ein Ordnerpfad; ob er voll ist, sagen erst die Pfadregeln des Systems (`isFullPath` in `register.ts`). */
export const accountFolder = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096), v.regex(/^\P{Cc}+$/u))
/** Die gehashte Kontokennung (SHA-256, hexadezimal): So passt nie eine E-Mail-Adresse hinein. */
export const accountHash = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))

export const accountSchema = v.object({
  id: instanceId,
  provider: accountProvider,
  name: accountName,
  folder: accountFolder,
  accountId: v.exactOptional(accountHash)
})
export type Account = v.InferOutput<typeof accountSchema>

/** Das erste Konto behält die Kennung der bisherigen Instanz (D3); sein Ordner ist immer der von `claudeDir()` (D2). */
export const FIRST_ACCOUNT = { id: targets.background.instanceId, provider: 'claude', name: 'Claude' } as const

/**
 * Das eine Konto von Codex (mehrere-konten/11, Q12): die Anmeldung der CLI. Es steht nur in der Liste, nie in
 * `accounts.json`; seine Kennung ist die Instanz `codex`.
 */
export const CODEX_ACCOUNT = { id: v.parse(instanceId, 'codex'), provider: 'codex', name: 'Codex' } as const

/**
 * Die Kontozustände (Entwurf, Tabelle „Kontozustände“), kein Sessionstatus. `duplicate` folgt aus dem Register, die
 * übrigen aus Anmeldung, Ordner und Kontingent (`providers/account-states.ts`).
 */
export const accountState = v.variant('kind', [
  v.object({ kind: v.picklist(['signed-in', 'signed-out', 'unreachable']) }),
  /** `until`: Zeitpunkt in Millisekunden seit 1970, wenn der Anbieter ihn nennt. */
  v.object({ kind: v.literal('limited'), until: v.exactOptional(v.number()) }),
  /** `name`: das früher eingetragene Konto, zu dem dieser Ordner auch gehört (Q18). */
  v.object({ kind: v.literal('duplicate'), name: v.string() })
])

/** Ein Konto, wie das Fenster es bekommt: ohne die gehashte Kennung. */
export const accountView = v.object({
  id: instanceId,
  provider: v.picklist([...accountProvider.options, 'codex']),
  name: v.string(),
  /** Der Ordner für die Anzeige, im Heimatordner mit `~`. */
  folder: v.string(),
  /** Das erste Konto lässt sich nur umbenennen (Q13). */
  first: v.boolean(),
  /** Gesetzt: Das Konto lässt sich weder umbenennen noch entfernen (Codex, mehrere-konten/11). */
  fixed: v.exactOptional(v.literal(true)),
  /** Ob ein Start es anbietet: kein doppeltes Konto, und seine Instanz hat ein Startziel. */
  startable: v.boolean(),
  /** Fehlt, solange der Zustand nicht gelesen ist. */
  state: v.exactOptional(accountState)
})
export type AccountState = v.InferOutput<typeof accountState>
export type AccountView = v.InferOutput<typeof accountView>

export const ACCOUNT_REASONS = [
  'invalid-name',
  'duplicate-name',
  'folder-not-absolute',
  'folder-missing',
  'not-a-folder',
  'folder-failed',
  'duplicate-folder',
  'unknown-account',
  'first-account',
  'sessions-running',
  /** Ob eine Session läuft, ließ sich nicht feststellen; dann bleibt das Konto. */
  'sessions-unknown',
  'unsaved'
] as const
export type AccountReason = (typeof ACCOUNT_REASONS)[number]
