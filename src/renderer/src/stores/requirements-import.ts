import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { latest } from '../util/latest'
import { trimmedFields, type ImportMapping, type ImportTicketType } from '../../../shared/workflow/import/mapping'
import type { ImportSurvey } from '../../../shared/workflow/import/survey-model'
import type { TriageStatus } from '../../../shared/workflow/model'
import {
  canImport,
  canPreview,
  emptyImportView,
  importResultOf,
  importWrites,
  rememberedMapping,
  sameFields,
  withField,
  withStatus,
  withTicketType,
  withTypeLevel,
  type FieldKey,
  type ImportDialogView,
  type ImportLevel,
  type ImportReason,
  type ProblemKind
} from '../workflow/requirements-import'
import { useEnvironmentStore } from './environment'
import { useSettingsStore } from './settings'
import { useWorkflowDialogsStore } from './workflow-dialogs'
import { useWorkflowNavigationStore } from './workflow-navigation'

/** Übersicht und vorgeschlagene Zuordnung einer Quelle. */
interface Counted {
  survey: ImportSurvey
  mapping: ImportMapping
}

/**
 * „Anforderungen importieren“ (workflow-board/62, Spec anforderungen-importieren): führt den Dialog durch
 * Quelle wählen (`workflow-import.choose`), Zuordnung (bei neuen Feldern `survey`), Vorschau und Import mit
 * Fortschritt. Jede Änderung verwirft die Vorschau; nur die letzte Antwort zählt. Die Zuordnung der Vorschau
 * merkt sich der Store je Ordner (`requirementsImport` in den Einstellungen, Entscheidung 11).
 */
export const useRequirementsImportStore = defineStore('requirements-import', () => {
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  const workflowDialogs = useWorkflowDialogsStore()
  const navigation = useWorkflowNavigationStore()
  // Flach: Zuordnung und Vorschau gehen als Eingabe über IPC, ein Proxy von Vue ließe sich nicht kopieren. Jede
  // Änderung ersetzt das ganze View-Model.
  const view = shallowRef<ImportDialogView>(emptyImportView())
  /** Die Quelle im Hauptprozess; die Oberfläche kennt nur das Token. */
  let token: string | undefined
  const next = latest()

  const folder = (): string | undefined => environment.environment?.path
  /** Die gemerkte Zuordnung des Ordners; die Einstellung formt nicht um, darum Feldnamen erst hier ohne Leerraum. */
  const remembered = (): ImportMapping | undefined => {
    const path = folder()
    const stored = path ? settings.values.requirementsImport[path] : undefined
    return stored && { ...stored, fields: trimmedFields(stored.fields) }
  }
  const patch = (change: Partial<ImportDialogView>): void => {
    view.value = { ...view.value, ...change }
  }

  /** Neu beginnen; späte Antworten verwerfen sich selbst. Die Quelle im Hauptprozess wird freigegeben. */
  function reset(): void {
    next()
    const held = token
    if (held) {
      api.workflowImport.release({ token: held }).catch((error: unknown) => {
        reportError('Anforderungen importieren: Freigeben', error)
      })
    }
    token = undefined
    view.value = emptyImportView()
  }

  /** Die Quelle ist im Hauptprozess nicht mehr gewählt: zurück zur Wahl. */
  function lost(): void {
    reset()
    patch({ refusal: 'unknown-token' })
  }

  /** `failed` aus Übersicht und Vorschau (`count-failed`) oder vom Schreiben (`write-failed`) mit eigenem Wort. */
  function refuse(reason: ImportReason, failed: 'count-failed' | 'write-failed' = 'count-failed'): void {
    if (reason === 'unknown-token') lost()
    else patch({ refusal: reason === 'failed' ? failed : reason, pending: false })
  }

  /** Schlägt ein Aufruf fehl, meldet er sich und der Dialog zeigt „failed“, wenn er noch gilt. */
  async function attempt(isLatest: () => boolean, label: string, work: () => Promise<void>, onFail: () => void) {
    try {
      await work()
    } catch (error) {
      if (!isLatest()) return
      reportError(`Anforderungen importieren: ${label}`, error)
      onFail()
    }
  }

  /** Mit gemerkten anderen Feldern zählt der Hauptprozess die Übersicht noch einmal. */
  async function recount(chosen: Counted & { token: string }, stored: ImportMapping | undefined): Promise<Counted> {
    if (!stored || sameFields(stored.fields, chosen.survey.fields)) return chosen
    const again = await api.workflowImport.survey({ token: chosen.token, fields: stored.fields })
    return 'reason' in again ? chosen : again
  }

  /** Ordnerdialog des Systems, dann die Übersicht und die Zuordnung, vorbelegt mit der gemerkten. */
  async function choose(): Promise<void> {
    const isLatest = next()
    const before = view.value.phase
    patch({ phase: { kind: 'reading' }, refusal: null })
    await attempt(
      isLatest,
      'Quelle',
      async () => {
        const chosen = await api.workflowImport.choose()
        if (!isLatest()) return
        if ('reason' in chosen)
          return patch({ phase: before, refusal: chosen.reason === 'cancelled' ? null : chosen.reason })
        token = chosen.token
        const stored = remembered()
        const { survey, mapping } = await recount(chosen, stored)
        if (!isLatest()) return
        view.value = {
          ...emptyImportView(),
          phase: { kind: 'mapping' },
          source: { name: chosen.name, files: chosen.files, skipped: chosen.skipped },
          survey,
          mapping: rememberedMapping(mapping, survey, stored),
          fieldsOpen: !survey.types.length
        }
      },
      () => patch({ phase: before, refusal: 'failed' })
    )
  }

  /** Jede Änderung an der Zuordnung verwirft die Vorschau. */
  function change(mapping: ImportMapping): void {
    next()
    patch({ mapping, preview: null, openProblems: [], pending: false, refusal: null })
  }

  const setLevel = (type: string, level: ImportLevel): void => {
    if (view.value.mapping) change(withTypeLevel(view.value.mapping, type, level))
  }
  const setTicketType = (type: string, ticketType: ImportTicketType): void => {
    if (view.value.mapping) change(withTicketType(view.value.mapping, type, ticketType))
  }
  const setStatus = (value: string, status: TriageStatus): void => {
    if (view.value.mapping) change(withStatus(view.value.mapping, value, status))
  }

  /** Ein anderes Feld: Typen und Status neu gezählt; die Wahl bleibt für Werte, die es noch gibt. */
  async function setField(key: FieldKey, value: string): Promise<void> {
    const current = view.value.mapping
    const fields = current ? withField(current.fields, key, value) : undefined
    const source = token
    if (!current || !fields || !source) return
    change({ ...current, fields })
    const isLatest = next()
    patch({ pending: true })
    await attempt(
      isLatest,
      'Auswertung',
      async () => {
        const counted = await api.workflowImport.survey({ token: source, fields })
        if (!isLatest()) return
        if ('reason' in counted) return refuse(counted.reason)
        const mapping = rememberedMapping(counted.mapping, counted.survey, view.value.mapping ?? undefined)
        patch({ survey: counted.survey, mapping, pending: false })
      },
      () => refuse('count-failed')
    )
  }

  /** Rechnet die Vorschau, ohne zu schreiben, und merkt die Zuordnung für den Ordner. */
  async function preview(): Promise<void> {
    const mapping = view.value.mapping
    if (!canPreview(view.value) || !mapping || !token) return
    const isLatest = next()
    patch({ pending: true, refusal: null })
    try {
      const counted = await api.workflowImport.preview({ token, mapping })
      if (!isLatest()) return
      if ('reason' in counted) return refuse(counted.reason)
      patch({ preview: counted, openProblems: [], pending: false })
      const path = folder()
      if (path) settings.setEntry('requirementsImport', path, mapping)
    } catch (error) {
      if (!isLatest()) return
      reportError('Anforderungen importieren: Vorschau', error)
      refuse('count-failed')
    }
  }

  /**
   * Schreibt; der Fortschritt kommt als Ereignis, nur der zu diesem Token zählt.
   * Wie jede Antwort gilt auch das Ergebnis nur, solange der Dialog nicht neu begonnen hat (`next`).
   */
  async function start(): Promise<void> {
    const { mapping, preview } = view.value
    const running = token
    if (!canImport(view.value) || !mapping || !preview || !running) return
    const isLatest = next()
    patch({ phase: { kind: 'writing', done: 0, total: importWrites(preview) }, refusal: null })
    const off = api.workflowImport.onProgress((progress) => {
      if (isLatest() && progress.token === running && view.value.phase.kind === 'writing')
        patch({ phase: { kind: 'writing', done: progress.done, total: progress.total } })
    })
    try {
      await attempt(
        isLatest,
        'Schreiben',
        async () => {
          const ran = await api.workflowImport.run({ token: running, mapping })
          if (!isLatest()) return
          if (!('reason' in ran)) return patch({ phase: { kind: 'done', result: importResultOf(ran) } })
          patch({ phase: { kind: 'mapping' } })
          refuse(ran.reason, 'write-failed')
        },
        () => patch({ phase: { kind: 'mapping' }, refusal: 'write-failed' })
      )
    } finally {
      off()
    }
  }

  function toggleProblem(kind: ProblemKind, open: boolean): void {
    const rest = view.value.openProblems.filter((one) => one !== kind)
    patch({ openProblems: open ? [...rest, kind] : rest })
  }

  /** „Zum Feature Backlog“: zu und die Übersicht mit den neuen Epics und Features. */
  function toBacklog(): void {
    workflowDialogs.close()
    navigation.showFeatures()
  }

  return {
    view,
    reset,
    choose,
    setField,
    setLevel,
    setTicketType,
    setStatus,
    setFieldsOpen: (open: boolean) => patch({ fieldsOpen: open }),
    preview,
    start,
    toggleProblem,
    toBacklog
  }
})
