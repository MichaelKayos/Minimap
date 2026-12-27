/**
 * Das Designsystem einer Ideation (design-systems/11, D12, D16, D20): seine
 * `DESIGN.md` aus dem Ordner des Fensters (S8), eigen oder verknüpft,
 * gedeckelt auf 24 KB, dazu der Token-Block aus seinen gültigen Tokens. Was
 * die Ideation damit tut (Prompt, Prüfung des Blocks), steht bei den
 * Assistenten (`src/main/studio-assistants/idea-design.ts`, erweiterungen/30).
 */
import { childEntry, type AbsolutePath } from '../../shared/brands'
import type { IdeaFailure } from '../../shared/contract/ideation'
import { IDEA_DESIGN_LIMIT_BYTES } from '../../shared/studio/design-system'
import { tokensCss } from '../../shared/studio/design-tokens'
import type { IdeaDesignSystem } from '../../shared/studio/idea-design'
import type { EnvironmentFiles } from '../ports/environment-files'
import { DESIGN_SYSTEMS_FOLDER, MAX_DESIGN_BYTES, designSource } from './design-systems-read'
import { readDesignText } from './design-system-text'

const invalid = { reason: 'design-system-invalid' } as const

/**
 * Liest das Designsystem `id`: `missing`, wenn es seinen Ordner nicht gibt;
 * `design-system-too-large` über 24 KB; `design-system-invalid`, wenn seine
 * `DESIGN.md` fehlt, sich nicht liest oder ihre Tokens nicht gelten (D20:
 * ohne gültige Tokens kein gültiger Block).
 */
export async function ideaDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string
): Promise<IdeaDesignSystem | IdeaFailure> {
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!folder || (await files.kind(environment, folder)) !== 'folder') return { reason: 'missing' }
  const source = await designSource(files, environment, folder)
  if ('invalid' in source) return invalid
  const read = await files.readText(environment, source.entry, { maxBytes: MAX_DESIGN_BYTES })
  if ('reason' in read) return read.reason === 'too-large' ? { reason: 'design-system-too-large' } : invalid
  if (Buffer.byteLength(read.text, 'utf8') > IDEA_DESIGN_LIMIT_BYTES) return { reason: 'design-system-too-large' }
  const design = readDesignText(read.text)
  if ('reason' in design) return invalid
  return {
    id,
    design: read.text,
    css: tokensCss(design.tokens),
    guidanceHash: files.hash.sha256OfText(design.guidance)
  }
}
