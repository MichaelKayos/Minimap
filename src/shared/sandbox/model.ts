/** Sandbox-Projekte (ADR 0048): was Hauptprozess und Oberfläche gemeinsam über sie wissen. */
import * as v from 'valibot'
import type { FileReason } from '../file-problem'

/** Warum das Anlegen nicht ging. `no-git`: Git fehlt oder ist zu alt. */
export const SANDBOX_FAILURES = ['no-git', 'no-space', 'denied', 'failed'] as const

export type SandboxFailure = (typeof SANDBOX_FAILURES)[number]

/** Das Ergebnis des Anlegens über den Vertrag; den Ordner öffnet der Hauptprozess selbst. */
export type SandboxReply = { created: true } | { reason: SandboxFailure }

/** Der Grund des Anlegens zu einem Grund des Datei-Ports. */
export function sandboxFailureOf(reason: FileReason | 'other-drive' | undefined): SandboxFailure {
  if (reason === 'no-space') return 'no-space'
  return reason === 'denied' || reason === 'read-only' ? 'denied' : 'failed'
}

/** Millisekunden seit 1970, die `Date` darstellen kann. */
export const createdAtSchema = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8.64e15))

/** Was von einer Sandbox auch ohne ihre Markierung gilt: am Eintrag der zuletzt geöffneten Ordner. */
export const sandboxFactsSchema = v.object({ createdAt: createdAtSchema })

export type SandboxFacts = v.InferOutput<typeof sandboxFactsSchema>
