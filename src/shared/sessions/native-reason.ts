/**
 * Die geschlossene Liste der Gründe einer nativen Session (`nativeReason`), in einem eigenen kleinen Modul, damit das
 * Typenpaket der Erweiterungs-API (`LastRunInfo.reason`) nur diese Liste mitbringt, nicht alle Schemas aus
 * `./native-values.ts`. `native-values.ts` gibt sie weiter; eine Quelle.
 */
import * as v from 'valibot'
import { turnFailureReasonSchema } from '../agent-provider'

export const nativeReason = v.picklist([
  ...turnFailureReasonSchema.options,
  'incompatible',
  'not-entitled',
  'expired',
  'revoked',
  'missing-folder',
  'folder-busy',
  'connection-lost',
  'unsupported',
  'busy',
  'wrong-account',
  'wrong-request',
  'wrong-run',
  'wrong-session',
  'corrupt',
  'unsupported-version',
  'missing',
  'unavailable',
  'invalid',
  // Ein Eintrag `minimap` in der Codex-Konfiguration des Projekts verhindert den Start (agenten-zugriff/27).
  'server-conflict',
  // Die Enden eines Laufs der eigenen Schleife (ollama-integration/06): Schrittgrenze (G27), Kontext voll (G7),
  // der lokale Server brach weg (G18).
  'step-limit',
  'context-full',
  // Die Ausgabe des Anbieters überschritt eine Grenze von Minimap (remote-control/153).
  'output-limit',
  'server-crashed'
])
export type NativeReason = v.InferOutput<typeof nativeReason>

/** Session oder Arbeitsordner sind gerade vergeben; `folder-busy` sagt, dass es am Ordner liegt (remote-control/330). */
export const isOccupied = (reason: string | undefined): boolean => reason === 'busy' || reason === 'folder-busy'
