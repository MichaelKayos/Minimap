/** Daten für die Tests von „Anforderungen importieren“ (workflow-board/62): Antworten von `workflow-import.*`. */
import { defaultImportFields, type ImportFields, type ImportMapping } from '@src/shared/workflow/import/mapping'
import type { ImportPreview } from '@src/shared/workflow/import/preview'
import type { ImportSurvey } from '@src/shared/workflow/import/survey-model'

/** Vier Dateien: drei PBI mit Status „Done“, ein Feature. */
export const importSurvey = (fields: ImportFields = defaultImportFields): ImportSurvey => ({
  fields,
  files: 4,
  withoutType: 0,
  types: [
    { value: 'PBI', count: 3, statuses: [{ value: 'Done', count: 3 }] },
    { value: 'Feature', count: 1, statuses: [] }
  ]
})

export const importMapping = (fields: ImportFields = defaultImportFields): ImportMapping => ({
  fields,
  types: { PBI: { level: 'ticket', ticketType: 'task' }, Feature: { level: 'feature' } },
  statuses: { Done: 'resolved' }
})

/** Eine Vorschau: ein Feature, drei Tickets, nichts übersprungen. */
export const importPreview = (over: Partial<ImportPreview> = {}): ImportPreview => ({
  epics: { fresh: 0, reused: 0 },
  features: 1,
  tickets: 3,
  counts: {
    epic: 0,
    feature: 1,
    ticket: 3,
    'without-feature': 0,
    'parent-not-found': 0,
    'duplicate-name': 0,
    skipped: 0,
    'invalid-frontmatter': 0,
    'already-imported': 0
  },
  lists: {
    'without-feature': [],
    'parent-not-found': [],
    'duplicate-name': [],
    skipped: [],
    'invalid-frontmatter': [],
    'already-imported': []
  },
  ...over
})

/** Die Antwort von `workflow-import.choose` für den Ordner „Anforderungen“. */
export const chosenSource = {
  token: 't1',
  name: 'Anforderungen',
  files: 4,
  skipped: [],
  survey: importSurvey(),
  mapping: importMapping()
}
