import * as v from 'valibot'
import { frontmatterField, normalize, scalar, splitMarkdown } from './markdown'

const idea = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  status: v.fallback(v.picklist(['offen', 'verworfen']), 'offen')
})
export type ProjectIdea = v.InferOutput<typeof idea>

/** Die Nummer bleibt beim Umbenennen der Datei erhalten. */
export function readIdea(id: string, text: string): ProjectIdea {
  const { frontmatter, body } = splitMarkdown(normalize(text))
  const field = (name: string) => scalar(frontmatterField(frontmatter, name)).trim()
  const title = field('title') || /^#[ \t]+(.+)$/m.exec(body)?.[1]?.trim() || id
  const status = /^\*\*Status:\*\*[ \t]*([^\n]*)$/m.exec(body)?.[1]?.trim()
  return v.parse(idea, { id, title, description: field('description'), status })
}

/** Nur die angehängten Features zählen. Eine manuelle Verwerfung hat Vorrang. */
export function ideaStatus(idea: ProjectIdea, linkedClosed: readonly boolean[]) {
  if (idea.status === 'verworfen' || !linkedClosed.length) return idea.status
  return linkedClosed.every(Boolean) ? 'umgesetzt' : 'verfolgt'
}
