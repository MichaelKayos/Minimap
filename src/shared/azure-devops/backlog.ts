/** Das abgerufene Backlog eines Ordners, wie es die Seite „Azure DevOps“ zeigt (azure-devops/03). */
import * as v from 'valibot'
import { azureReasons } from './reasons'

/**
 * Warum ein Abruf endete, ohne fertig zu werden: die Gründe des Dienstes und die eigenen. `changed`: Der Ordner ist nicht
 * mehr mit diesem Projekt verbunden. `fetching`: Für den Ordner läuft schon ein Abruf. `not-written`: Der Ordner des
 * Backlogs ließ sich nicht anlegen.
 */
export const fetchReasons = [...azureReasons, 'changed', 'fetching', 'not-written'] as const
export type FetchReason = (typeof fetchReasons)[number]

/**
 * Warum der Abruf eine Datei stehen ließ. `edited`: von Hand geändert, der Nutzer behält sie. `foreign`: nicht
 * zuzuordnen. `unseen`: Azure DevOps nennt das Work Item nicht mehr, meldet es aber auch nicht als erledigt. `changed`:
 * Datei oder Work Item änderte sich während des Abrufs. `not-written`, `not-removed`: Schreiben oder Entfernen ging nicht.
 */
const keptReasons = ['edited', 'foreign', 'unseen', 'changed', 'not-written', 'not-removed'] as const

const count = v.pipe(v.number(), v.integer(), v.minValue(0))

/** `total` fehlt, bis die Nummern gelesen sind. */
const fetchProgressSchema = v.object({ done: count, total: v.optional(count) })
export type FetchProgress = v.InferOutput<typeof fetchProgressSchema>

export const fetchReportSchema = v.object({
  /**
   * Die Dateien haben nicht den Stand aus Azure DevOps. Was der Nutzer behält (`edited`) und was er nicht mehr sieht
   * (`unseen`), zählt nicht: Ein neuer Abruf änderte daran nichts.
   */
  incomplete: v.boolean(),
  /** Die Dateien, die der Abruf nicht angefasst hat, nach Nummer. */
  kept: v.array(v.object({ file: v.string(), why: v.picklist(keptReasons) }))
})
export type FetchReport = v.InferOutput<typeof fetchReportSchema>
export type KeptFile = FetchReport['kept'][number]

/** Ein Work Item, wie es in seiner Datei steht: Texte nur zum Anzeigen, nie als HTML oder Markdown. */
export const backlogItemSchema = v.object({
  id: count,
  title: v.optional(v.string()),
  type: v.optional(v.string()),
  state: v.optional(v.string()),
  parent: v.optional(count),
  assigned: v.optional(v.string()),
  /** Volle Pfade mit dem Projekt vorn, etwa `Projekt\Portal`. */
  iteration: v.optional(v.string()),
  area: v.optional(v.string()),
  /** Seit dem Abruf von Hand geändert. */
  edited: v.boolean()
})
export type BacklogItem = v.InferOutput<typeof backlogItemSchema>

/** Was „Überschreiben“ mit einer von Hand geänderten Datei macht. */
const editedFileSchema = v.object({
  file: v.string(),
  title: v.optional(v.string()),
  change: v.picklist(['update', 'remove'])
})
export type EditedFile = v.InferOutput<typeof editedFileSchema>

/** Eine Antwort für alle genannten Dateien (Entscheidung 16 im Plan). */
export const overwriteAnswers = ['keep', 'overwrite'] as const
export type OverwriteAnswer = (typeof overwriteAnswers)[number]

/** Der Abruf wartet: Was wird aus den von Hand geänderten Dateien? */
const overwriteQuestionSchema = v.object({ id: v.string(), files: v.array(editedFileSchema) })
export type OverwriteQuestion = v.InferOutput<typeof overwriteQuestionSchema>

export const backlogStateSchema = v.object({
  /** Der letzte Abruf auf diesem Rechner, der bis zum Ende lief (Millisekunden seit 1970). */
  fetched: v.optional(v.object({ at: v.number(), incomplete: v.boolean() })),
  /** Dateien der Verbindung im Ordner, und wie viele davon von Hand geändert sind. */
  items: count,
  edited: count,
  running: v.optional(fetchProgressSchema),
  /** Nur im Fenster, das abruft. */
  question: v.optional(overwriteQuestionSchema)
})
export type BacklogState = v.InferOutput<typeof backlogStateSchema>
