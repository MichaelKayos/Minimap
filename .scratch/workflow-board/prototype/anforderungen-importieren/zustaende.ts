/**
 * Zustände, Randfälle und erfundene Antworten des Clickdummys „Anforderungen importieren“ (workflow-board/61, gebaut
 * in 62). Der Dialog ist der echte aus `src/` mit seinem Store; nur `workflow-import.*` antwortet hier: Die Quelle ist
 * ein ausgedachter Vault eines Tischreservierungs-Produkts, Namen und Pfade sind erfunden. Die Antworten lesen
 * Zustand und Randfälle erst beim Aufruf (`useClickdummy`).
 */
import { contract } from '@src/shared/contract'
import type { FileProblem } from '@src/shared/file-problem'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { defaultImportFields, typeTarget, type ImportMapping } from '@src/shared/workflow/import/mapping'
import type { ImportPreview } from '@src/shared/workflow/import/preview'
import type { ImportSurvey } from '@src/shared/workflow/import/survey-model'
import { useClickdummy, type ClickdummyData, type EdgeCase } from '@clickdummy/kit'

/** Das Feature Backlog ohne Dialog. */
export const closedState = 'backlog'

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  [closedState]: 'Feature Backlog, Dialog zu',
  quelle: '1 Dialog offen, keine Quelle',
  liest: '2 Quelle wird gelesen',
  zuordnung: '3 Gelesen: Typen und Status',
  felder: '3a Felder aufgeklappt',
  vorschau: '4 Vorschau berechnet',
  probleme: '4a Problemzeilen aufgeklappt',
  schreibt: '5 Schreibt (312 von 667)',
  ergebnis: '6 Ergebnis'
}

export const edgeCases: Record<string, EdgeCase> = {
  'leere-quelle': { label: 'Leere Quelle (keine .md)' },
  'keine-typen': { label: 'Keine Typen gefunden' },
  'viele-typen': { label: 'Viele Typen (20)' },
  teilfehler: { label: 'Teilfehler beim Schreiben' },
  'zweiter-import': { label: 'Zweiter Import (alles schon importiert)' }
}

export const hint =
  'Im Feature Backlog öffnet ⋯ in der Kopfzeile „Anforderungen importieren …“. „Ordner wählen …“ steht für den ' +
  'Ordnerdialog des Systems. Jede Änderung an Feldern, Typen oder Status verwirft die Vorschau; „Importieren“ geht ' +
  'erst nach „Vorschau“. Randfälle kombinieren sich mit den Zuständen, etwa Vorschau mit „Zweiter Import“.'

type Counted = [value: string, count: number]
const type = (value: string, ...statuses: Counted[]) => ({
  value,
  count: statuses.reduce((sum, [, count]) => sum + count, 0),
  statuses: statuses.map(([status, count]) => ({ value: status, count }))
})

const baseTypes = [
  type('PBI', ['New', 420], ['Done', 72], ['In Test', 41], ['In Progress', 17], ['', 6], ['Ready', 1], ['Removed', 2]),
  type('Feature', ['New', 88], ['Done', 5], ['Scoped', 5], ['Designed', 1]),
  type('Epic', ['New', 9]),
  type('Issue', ['New', 3], ['Done', 2]),
  type('Domain Card', ['', 4]),
  type('UserStory', ['New', 2], ['Removed', 1]),
  type('Documentation', ['', 1])
]

const moreTypes = [
  ['Test Case', 21],
  ['Task', 15],
  ['Meeting Note', 12],
  ['Idea', 11],
  ['Bug', 8],
  ['Decision', 7],
  ['Spike', 6],
  ['Risk', 4],
  ['Release', 4],
  ['Persona', 3],
  ['Glossary', 2],
  ['Story', 2]
].map(([name, count]) => type(name as string, ['New', count as number]))

const problems = {
  'parent-not-found': [
    'Reservierung/PBI-0412 Tisch umbuchen.md',
    'Reservierung/PBI-0417 Warteliste zusammenführen.md',
    'Kasse/PBI-0233 Trinkgeld aufteilen.md',
    'Kasse/PBI-0240 Beleg per Mail.md',
    'Allgemein/UserStory Gast ohne Konto.md',
    'Allgemein/PBI-0602 Sprachwahl merken.md',
    'Archiv/PBI-0019 Alter Export.md'
  ],
  'duplicate-name': ['Reservierung/Stornierung.md', 'Kasse/Stornierung.md'],
  'without-feature': Array.from({ length: 12 }, (_, at) => `Inbox/PBI-07${String(at + 1).padStart(2, '0')} Idee.md`)
}

const isOn = (edgeCase: string): boolean => useClickdummy().isOn(edgeCase)
const stateIs = (...names: string[]): boolean => names.includes(useClickdummy().state.value)

/** Die gelesene Quelle, je nach Randfall. */
function surveyNow(fields: ImportSurvey['fields']): ImportSurvey {
  if (isOn('keine-typen')) return { fields, files: 683, withoutType: 683, types: [] }
  const types = isOn('viele-typen') ? [...baseTypes, ...moreTypes] : baseTypes
  const withoutType = 3
  return { fields, files: types.reduce((sum, one) => sum + one.count, withoutType), withoutType, types }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Zählt nach der Wahl wie der Plan: Stufen, Übersprungenes, schon Importiertes und die Problemzeilen. */
function previewOf(mapping: ImportMapping): ImportPreview {
  const survey = surveyNow(mapping.fields)
  const sum = (level: string): number =>
    survey.types.filter(({ value }) => typeTarget(mapping, value).level === level).reduce((n, one) => n + one.count, 0)
  const second = isOn('zweiter-import')
  const epics = sum('epic')
  const reused = second ? epics : Math.min(epics, 2)
  const tickets = second ? 0 : sum('ticket')
  const features = second ? 0 : sum('feature') + (tickets ? 1 : 0)
  const listed = tickets ? problems : { 'parent-not-found': [], 'duplicate-name': [], 'without-feature': [] }
  const already = second ? sum('feature') + sum('ticket') : 0
  return {
    epics: { fresh: epics - reused, reused },
    features,
    tickets,
    counts: {
      epic: epics,
      feature: features,
      ticket: tickets,
      'parent-not-found': listed['parent-not-found'].length,
      'duplicate-name': listed['duplicate-name'].length,
      'without-feature': listed['without-feature'].length,
      skipped: sum('skip') + survey.withoutType,
      'invalid-frontmatter': 0,
      'already-imported': already
    },
    lists: { ...listed, skipped: [], 'invalid-frontmatter': [], 'already-imported': [] }
  }
}

const failures: FileProblem[] = [
  { entry: '.scratch/reservierung/issues/14-tisch-umbuchen.md', reason: 'exists' },
  { entry: '.scratch/kasse/spec.md', reason: 'denied' },
  { entry: '.scratch/kasse/issues/03-beleg-per-mail.md', reason: 'locked' }
]

/** Schreibt scheinbar: Fortschritt in Schritten; im Zustand „Schreibt“ bleibt er bei 312 stehen. */
async function write(sample: Parameters<ClickdummyData>[0], token: string, preview: ImportPreview) {
  const total = preview.features + preview.tickets
  const stop = stateIs('schreibt') ? Math.min(312, total) : total
  for (let done = 0; done < stop; done = Math.min(stop, done + 9)) {
    sample.emit(contract.workflowImport.progress, { token, done, total })
    await wait(stateIs('ergebnis') ? 0 : 40)
  }
  sample.emit(contract.workflowImport.progress, { token, done: stop, total })
  if (stop < total) await new Promise(() => undefined)
  const failed = isOn('teilfehler') ? failures : []
  const specs = Array.from({ length: preview.features }, (_, at) => `.scratch/feature-${at + 1}/spec.md`)
  const tickets = Array.from({ length: preview.tickets }, (_, at) => `.scratch/feature-1/issues/${at + 1}.md`)
  const written = [...specs, ...tickets]
  return {
    epics: Array.from({ length: preview.epics.fresh }, (_, at) => `epic-${at + 1}`),
    created: written.slice(0, written.length - failed.length),
    failed
  }
}

/** Die Antworten von `workflow-import.*`; „Ordner wählen …“ liest eine knappe Sekunde, über den Hash sofort. */
export const answerImport: ClickdummyData = (sample) => {
  const { workflowImport } = contract
  sample.answer(workflowImport.choose, async () => {
    if (stateIs('quelle', 'liest')) await wait(900)
    if (isOn('leere-quelle')) return { reason: 'no-files' as const }
    const survey = surveyNow(defaultImportFields)
    const mapping = defaultImportMapping(survey)
    return { token: 'clickdummy', name: 'Anforderungen', files: survey.files, skipped: [], survey, mapping }
  })
  sample.answer(workflowImport.survey, ({ fields }) => {
    const survey = surveyNow(fields)
    return { survey, mapping: defaultImportMapping(survey) }
  })
  sample.answer(workflowImport.preview, ({ mapping }) => previewOf(mapping))
  sample.answer(workflowImport.run, ({ token, mapping }) => write(sample, token, previewOf(mapping)))
}
