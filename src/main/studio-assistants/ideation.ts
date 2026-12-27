import { Script } from 'node:vm'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { IdeaFailure, IdeaRequest } from '../../shared/contract/ideation'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { hasCredentials } from '../../shared/util/credentials'
import { readOnlyReply, type ReplyPorts } from '../providers'
import type { IdeaDesignSystem } from '../../shared/studio/idea-design'
import { carriesDesignBlock, designSystemLines, ideaBudget, placeIdeaTokens } from './idea-design'

const invalid = { reason: 'invalid' } as const
const insights = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    insights: v.pipe(
      v.array(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(800))),
      v.minLength(1),
      v.maxLength(6)
    )
  })
)
/** Was Clickdummy und Recherche brauchen: den Anbieter und die Texte des Katalogs der Prompts (cli-aufrufe/22). */
type IdeaPorts = ReplyPorts & { promptText: PromptTextOf }

/** So groß darf ein Entwurf werden, ohne den Block des Designsystems. */
const MAX_IDEA_BYTES = 40000

function designPrompt(
  texts: PromptTextOf,
  { idea, feedback }: IdeaRequest,
  previous?: string,
  system?: IdeaDesignSystem
) {
  return [
    'Minimap: studio-clickdummy',
    texts('studio.frame'),
    texts('studio.clickdummy'),
    texts(previous === undefined ? 'studio.clickdummy.first' : 'studio.clickdummy.revise'),
    ...designSystemLines(system, texts),
    JSON.stringify({ idea, feedback, previous })
  ].join('\n')
}

// Qualitätsprüfung vor der Ablage. Das Netz und andere Dateien sperrt die
// Gastansicht mit FRAME_CSP und ihrer eigenen Anfragenregel.
const forbidden = [
  /<(?:iframe|frame|base|embed|object|link)\b/i,
  /[\s:](?:src|srcset|href|action|formaction|poster|http-equiv)\s*=/i,
  /@import\b|\b(?:url|fetch|import|eval|WebSocket|XMLHttpRequest|EventSource|sendBeacon|open)\s*\(/i,
  /\b(?:localStorage|sessionStorage|indexedDB|location\s*[.=])/i
]

function interactive(html: string) {
  const scripts = [...html.matchAll(/<script\b/gi)]
  if (scripts.length !== 1) return false
  const code = /<script\s*>([\s\S]*?)<\/script\s*>/i.exec(html)?.[1]
  if (!code || !/(?:\baddEventListener\s*\(|\bon(?:click|input|change|submit|keydown)\s*=)/.test(code)) return false
  try {
    // Nur Syntaxprüfung. Das Skript wird im Hauptprozess nie ausgeführt.
    new Script(code)
    return true
  } catch {
    return false
  }
}

const documentSchema = (system: IdeaDesignSystem | undefined) =>
  v.pipe(
    v.string(),
    v.check((html) => Buffer.byteLength(html, 'utf8') <= ideaBudget(MAX_IDEA_BYTES, system)),
    v.regex(/^<!doctype\s+html\s*>\s*<html\b[^>]*>[\s\S]*?<body\b[^>]*>[\s\S]*<\/body>\s*<\/html>$/i),
    v.regex(/<(?:button|input|select|textarea|summary|canvas)\b/i),
    // Auch im Block des Designsystems bleiben `url(` und `@import` verboten.
    v.check((html) => !forbidden.some((pattern) => pattern.test(html))),
    v.check((html) => carriesDesignBlock(html, system)),
    v.check(interactive)
  )

export async function generateIdea(
  ports: IdeaPorts,
  environment: AbsolutePath,
  request: IdeaRequest,
  previous: string | undefined,
  signal: AbortSignal,
  system?: IdeaDesignSystem
): Promise<{ html: string } | IdeaFailure> {
  const prompt = designPrompt(ports.promptText, request, previous, system)
  const response = await readOnlyReply(ports, environment, 'studio-clickdummy', prompt, signal)
  if ('reason' in response) return response
  const result = v.safeParse(documentSchema(system), response.body.trim(), { abortEarly: true })
  // Minimap setzt die Tokens selbst (D16), damit jede Fassung die gültigen trägt.
  const html = result.success ? placeIdeaTokens(result.output, system) : undefined
  return html !== undefined && html !== previous?.trim() ? { html } : invalid
}

export async function researchIdea(
  ports: IdeaPorts,
  environment: AbsolutePath,
  { idea, feedback }: IdeaRequest,
  signal: AbortSignal
): Promise<{ insights: string[] } | IdeaFailure> {
  const texts = ports.promptText
  const prompt = [
    'Minimap: studio-research',
    texts('studio.frame'),
    texts('studio.research'),
    JSON.stringify({ idea, feedback })
  ].join('\n')
  const response = await readOnlyReply(ports, environment, 'studio-research', prompt, signal)
  if ('reason' in response) return response
  const result = v.safeParse(insights, response.body)
  if (!result.success) return invalid
  return result.output.insights.some(hasCredentials) ? { reason: 'sensitive' } : result.output
}
