import type { ImportSourceFile } from '@src/shared/workflow/import/source'
import type { ImportExisting } from '@src/shared/workflow/import/plan-model'

/** Eine Quelldatei mit Frontmatter aus `fields` (Werte wörtlich als YAML) und Text. */
export function sourceFile(path: string, fields: Record<string, string>, body = ''): ImportSourceFile {
  const head = Object.entries(fields).map(([key, value]) => `${key}: ${value}`)
  return { path, text: ['---', ...head, '---', body].join('\n') }
}

export const noExisting: ImportExisting = { featureFolders: [], epics: [], importedFrom: [] }

export const labels = { withoutFeature: 'Ohne Feature' }
