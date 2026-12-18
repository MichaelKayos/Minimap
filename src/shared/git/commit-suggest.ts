/**
 * Reine Regeln für den Commit-Nachrichten-Vorschlag per `claude -p`
 * (git-integration/07, I10): Gründe aus einer geschlossenen Menge, Kürzen des
 * vorgemerkten Diffs, Prompt-Aufbau und Bereinigen der Antwort. Keine
 * Plattform, kein Dateisystem, keine Ausnahmen.
 */
import { MAX_MESSAGE_CHARS } from './action-args'

/** Alle Gründe, warum ein Vorschlag nicht gelang; die Oberfläche zeigt jeden als Wort. */
export const COMMIT_SUGGEST_REASONS = [
  'claude-missing',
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

/** Die Argumente für den normalen `claude`-Aufruf im Print-Modus ohne Konfigurationsänderung. */
export const CLAUDE_SUGGEST_ARGS = ['-p'] as const

const TRUNCATED_NOTE = '\n[... diff truncated ...]'

/** Kürzt einen Diff an einer Zeilengrenze auf höchstens `maxChars` Zeichen. */
export function clipDiff(diff: string, maxChars = MAX_SUGGEST_DIFF_CHARS): string {
  if (diff.length <= maxChars) return diff
  const cut = diff.lastIndexOf('\n', maxChars)
  const kept = cut >= 0 ? diff.slice(0, cut) : diff.slice(0, maxChars)
  return `${kept}${TRUNCATED_NOTE}`
}

/** Baut die Eingabe für `stdin` von `claude -p` aus dem vorgemerkten Diff. */
export function buildCommitSuggestPrompt(diff: string): string {
  return [
    'Write a concise Git commit message for the staged diff below.',
    'Output ONLY the commit message itself — no explanations, no markdown code fences, no surrounding quotes.',
    'Use a short imperative subject line (max ~72 characters). Add a blank line and a brief body only if the changes need extra context.',
    'Match the language used in the diff comments or existing style when clear.',
    '',
    '```diff',
    clipDiff(diff),
    '```'
  ].join('\n')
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
