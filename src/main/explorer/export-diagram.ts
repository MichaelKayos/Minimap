import type { AbsolutePath } from '../../shared/brands'
import type { OutputOf } from '../../shared/contract/define'
import type { preview } from '../../shared/contract/preview'
import { staticSvg, type DrawingPart } from '../../shared/diagram-file'
import { isMarkdownName } from '../../shared/explorer'
import { sniffImageType } from '../../shared/workflow/images'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

type Export = { path: string; name: string } & (
  | { format: 'svg'; parts: DrawingPart[] }
  | { format: 'png'; data: Uint8Array }
)

/** Nur eine neue Datei neben dem Dokument. Für SVG baut der Hauptprozess das XML selbst auf. */
export async function exportDiagram(
  files: EnvironmentFiles,
  root: AbsolutePath,
  request: Export
): Promise<OutputOf<typeof preview.exportDiagram>> {
  const { path, name, format } = request
  const refused = { reason: 'invalid' } as const
  if (!name || name.includes('/') || relativePath(name) !== name || !isMarkdownName(path)) return refused
  const source = relativePath(path)
  if (!source || source !== path || path.split('/').some((part) => part.toLowerCase() === '.git')) return refused
  const target = relativePath(path.slice(0, path.lastIndexOf('/') + 1) + name + '.' + format)
  if (!target || (await files.kind(root, source)) !== 'file') return refused
  const payload =
    format === 'svg'
      ? staticSvg(request.parts)
      : sniffImageType(request.data) === 'image/png'
        ? request.data
        : undefined
  if (!payload) return refused
  const result = await files.createExclusive(root, target, payload)
  return 'reason' in result ? result : { path: target }
}
