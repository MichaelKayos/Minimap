import * as v from 'valibot'
import { instanceId, providerTarget, type ProviderTarget } from './sessions/provider-target'
import { environmentPolicy } from './sessions/provider-policy'

export const targets = {
  background: v.parse(providerTarget, { instanceId: 'claude', kind: 'terminal' }),
  direct: v.parse(providerTarget, { instanceId: 'codex', kind: 'terminal' }),
  claudeChat: v.parse(providerTarget, { instanceId: 'claude', kind: 'native' }),
  chat: v.parse(providerTarget, { instanceId: 'codex', kind: 'native' }),
  gemini: v.parse(providerTarget, { instanceId: 'gemini', kind: 'terminal' }),
  // Nur als Chat (G1): Ollama hat keine Agenten-CLI, die ein Terminal tragen könnte.
  ollama: v.parse(providerTarget, { instanceId: 'ollama', kind: 'native' })
}
export function sameTarget(a: ProviderTarget, b: ProviderTarget) {
  return a.instanceId === b.instanceId && a.kind === b.kind
}
export const globalPreferences = v.strictObject({
  primary: providerTarget,
  remember: v.boolean(),
  disabled: v.pipe(v.array(instanceId), v.maxLength(100))
})
/** Eine Auswahl von Konten, wie sie je Ordner in den App-Daten steht (mehrere-konten/18). */
export const projectAccounts = v.pipe(v.array(instanceId), v.maxLength(100))
/**
 * Das Standardkonto für alle Ordner und für diesen (mehrere-konten/06, Q3, Q15): die Kennung eines eingetragenen Kontos.
 * Ohne Eintrag gilt für den Ordner das globale, sonst das erste Konto.
 */
const accountDefaults = v.object({
  account: v.exactOptional(instanceId),
  folderAccount: v.exactOptional(instanceId),
  /** Die Konten, die in diesem Projekt gelten (D19), auch das von Codex; ohne Eintrag alle, leer keins. */
  folderAccounts: v.exactOptional(projectAccounts)
})
export type AccountDefaults = v.InferOutput<typeof accountDefaults>
const fields = {
  ...globalPreferences.entries,
  ...accountDefaults.entries,
  folder: v.nullable(providerTarget),
  policy: v.nullable(environmentPolicy)
}
export const savePreferences = v.strictObject({ ...fields, expected: v.strictObject(fields), confirm: v.boolean() })
export type SavePreferences = v.InferOutput<typeof savePreferences>
export const executableFile = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(32767),
  v.regex(/^(?:[a-zA-Z]:[\\/]|\/|\\\\)[^\0\r\n]+$/)
)
export const preferences = v.strictObject({
  ...fields,
  last: v.nullable(providerTarget),
  /** Die Auswahl eines Ordners darüber oder des Hauptprojekts eines Worktrees; gilt mit, ist hier nicht änderbar. */
  inheritedAccounts: v.exactOptional(projectAccounts),
  /** Das Standardkonto des Hauptprojekts eines Worktrees (D23); gilt ohne eigenes. */
  inheritedAccount: v.exactOptional(instanceId),
  /** Worktree eines Projekts, das sich nicht feststellen lässt (D24): Hier startet kein Konto. */
  projectUnknown: v.exactOptional(v.literal(true)),
  file: v.nullable(executableFile)
})
export type ProviderPreferences = v.InferOutput<typeof preferences>
const settingsReason = v.picklist([
  'stale',
  'storage',
  'invalid-options',
  'confirm-disable',
  'canceled',
  'incompatible',
  'not-installed',
  'unavailable'
])
export const preferencesReply = v.union([
  v.strictObject({ value: preferences }),
  v.strictObject({ reason: settingsReason })
])
/** Nur „prüfen“: Wählen und Zurücksetzen des Programms gehen über `cliCalls.program` (cli-aufrufe/07). */
export const executableAction = v.picklist(['test'])
export const executableReply = v.union([
  v.strictObject({ value: v.nullable(executableFile) }),
  v.strictObject({ reason: settingsReason })
])
