/**
 * Reine Regeln für den Commit-Nachrichten-Vorschlag per `claude -p`
 * (git-integration/07, I10): Gründe aus einer geschlossenen Menge, Kürzen des
 * vorgemerkten Diffs, Prompt-Aufbau und Bereinigen der Antwort. Keine
 * Plattform, kein Dateisystem, keine Ausnahmen. Die Anweisung steht im Katalog
 * der Prompttexte (`commit.suggest`, cli-aufrufe/22).
 */
import { clip } from '../prompts/clip'
import type { PromptTextOf } from '../prompts/text-of'
import { MAX_MESSAGE_CHARS } from './action-args'

/** Alle Gründe, warum ein Vorschlag nicht gelang; die Oberfläche zeigt jeden als Wort. */
export const COMMIT_SUGGEST_REASONS = [
  'claude-missing',
  // Das Standardkonto ist in diesem Projekt aus (mehrere-konten/18).
  'account-off',
  'project-unknown',
  'no-repo',
  'worktree',
  'nothing-staged',
  'busy',
  'cancelled',
  'timeout',
  'empty',
  'failed'
] as const

export type CommitSuggestReason = (typeof COMMIT_SUGGEST_REASONS)[number]

export type CommitSuggestOutcome = { ok: true; message: string } | { ok: false; reason: CommitSuggestReason }

/** Höchstens so viele Zeichen des vorgemerkten Diffs gehen an `claude -p`. */
export const MAX_SUGGEST_DIFF_CHARS = 32_000

/** Höchstens so viele Zeichen liest der Hauptprozess aus `stdout` von `claude -p`. */
export const MAX_SUGGEST_OUTPUT_CHARS = 8_192

/** Zeitlimit für einen Vorschlag in Millisekunden. */
export const SUGGEST_TIMEOUT_MS = 60_000

/**
 * Baut die Eingabe für `stdin` von `claude -p` aus dem vorgemerkten Diff. Ein langer Diff wird über den Schutzsatz
 * gekürzt (`clip`: Kopf, `[…]`, Ende, an Zeichengrenzen); sonst bleibt er Byte für Byte, wie Git ihn liefert.
 */
export function buildCommitSuggestPrompt(diff: string, texts: PromptTextOf): string {
  return [texts('commit.suggest'), '', '```diff', clip(diff, MAX_SUGGEST_DIFF_CHARS, 'chars'), '```'].join('\n')
}

const CODE_FENCE = /^```[^\n]*\n([\s\S]*?)\n```$/

/** Bereinigt die Antwort von `claude -p`; `undefined`, wenn kein Text übrig bleibt. */
export function cleanSuggestedMessage(raw: string): string | undefined {
  let text = raw.replace(/\r\n?/g, '\n').trim()
  const fenced = CODE_FENCE.exec(text)
  if (fenced) text = fenced[1]!.trim()
  if (text.length > MAX_MESSAGE_CHARS) text = text.slice(0, MAX_MESSAGE_CHARS).trimEnd()
  return text === '' ? undefined : text
}
