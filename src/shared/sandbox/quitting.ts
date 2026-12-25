/** Sandbox-Projekte in der Rückfrage beim Beenden (ADR 0048, sandbox-projekt/09): Zeile, Wahl und Fortschritt. */
import * as v from 'valibot'
import { SANDBOX_ID } from './folder-name'

/** `remove`: löschen, Eigenes darin endet. `keep`: an einen gewählten Ort verschieben. */
const QUIT_SANDBOX_CHOICES = ['remove', 'keep'] as const
export type QuitSandboxChoice = (typeof QUIT_SANDBOX_CHOICES)[number]

/** Eine Zeile der Rückfrage. */
export interface QuitSandbox {
  /** Die sechs Zeichen aus der Markierung. */
  id: string
  name: string
  /** Commits, Stashes und Dateien; `null`: Der Stand ließ sich nicht rechtzeitig lesen. */
  changes: number | null
  worktrees: number
  /** Eigene Sessions, die dort laufen. */
  sessions: number
  /** Eigene Shells, in denen ein Programm läuft. */
  terminals: number
  /** Dort arbeitet Fremdes: Sie bleibt, ohne Wahl. */
  stays: boolean
}

const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const id = v.pipe(v.string(), v.regex(SANDBOX_ID))

export const quitSandboxSchema = v.object({
  id,
  name: v.string(),
  changes: v.nullable(count),
  worktrees: count,
  sessions: count,
  terminals: count,
  stays: v.boolean()
})

export const quitSandboxAnswerSchema = v.object({ id, choice: v.picklist(QUIT_SANDBOX_CHOICES) })
/** Die Wahl zu einer Zeile. Was fehlt oder niemand gefragt hat, gilt als nicht zugestimmt. */
export type QuitSandboxAnswer = v.InferOutput<typeof quitSandboxAnswerSchema>

/** So viele Antworten nimmt der Vertrag höchstens an. */
export const MAX_QUIT_SANDBOXES = 1000
