import type { ImportSourceFile } from '@src/shared/workflow/import/source'

// Über Vite eingelesen, weil shared keine Node-Module importiert; `.obsidian/` trifft das Muster nicht.
const raw = import.meta.glob<string>('@fixtures/workflow-board/import/quelle/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})

/** Die erfundene Quelle unter `fixtures/workflow-board/import/quelle/`, Pfade relativ zu ihr. */
export const fixtureFiles: ImportSourceFile[] = Object.entries(raw).map(([path, text]) => ({
  path: path.split('/import/quelle/')[1] ?? path,
  text
}))
