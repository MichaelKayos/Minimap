/** Markdown einer Nachricht, in einem Zug und ohne nachgeladene Pakete: Chat, Agent-Inbox und Handyseite. */
import type { Env } from 'markdown-it'
import { messagesFor, type Language } from '../../../shared/i18n'
import { markdown, type RenderEnv } from './markdown-base'

/** Linkdefinitionen (`[name]: ziel`) einer Nachricht, wie markdown-it sie in `env.references` sammelt. */
export type LinkReferences = Readonly<NonNullable<Env['references']>>

/**
 * Die Agent-Inbox bleibt ohne Callouts, Diagramme und nachladende Syntaxhervorhebung. `references` sind
 * Linkdefinitionen aus anderen Teilen derselben Nachricht (native-agent-sessions/55); eigene gehen vor.
 */
export function renderMessageMarkdown(source: string, language: Language, references?: LinkReferences): string {
  const env: RenderEnv & Env = { texts: messagesFor(language).files.markdown }
  // Eine Kopie: markdown-it trägt die Definitionen des Blocks in `env.references` nach.
  if (references) env.references = { ...references }
  return markdown.render(source, env)
}

/** Die Linkdefinitionen einer Nachricht, ohne sie darzustellen. */
export function messageReferences(source: string): LinkReferences {
  const env: Env = {}
  markdown.parse(source, env)
  return env.references ?? {}
}

/** Nur Überschriften auf erster Dokumentebene zählen, nie Zitate oder Codeblöcke. */
export function handoffSections(source: string) {
  const lines = source.split(/\r?\n/)
  const tokens = markdown.parse(source, {})
  const sections: { title: string; body: string }[] = []
  let title = ''
  let start = 0
  function finish(end: number) {
    const body = lines.slice(start, end).join('\n')
    if (title || body.trim()) sections.push({ title, body })
  }
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || token.tag !== 'h2' || token.level !== 0 || !token.map) continue
    finish(token.map[0])
    title = tokens[index + 1]?.content ?? ''
    start = token.map[1]
  }
  finish(lines.length)
  return sections
}

/** Ein Block oberster Ebene einer Nachricht: Art ohne `_open`, Zeilen `[start, end)` und Zeichen (Zaun, Überschrift). */
export interface MessageBlock {
  type: string
  start: number
  end: number
  markup: string
}

/** Die Blöcke oberster Ebene, so wie `renderMessageMarkdown` sie sieht (native-agent-sessions/55). */
export function messageBlocks(source: string): MessageBlock[] {
  return markdown.parse(source, {}).flatMap((token) => {
    if (token.level !== 0 || token.nesting === -1 || !token.map) return []
    return [{ type: token.type.replace(/_open$/, ''), start: token.map[0], end: token.map[1], markup: token.markup }]
  })
}
