/**
 * Die Eingaben auf den Seiten der Releases, je Datei (releases/08 und 10, D8): Name, Zieldatum, Status und
 * Freigabekriterien, die vom gelesenen Stand abweichen. Nichts davon ist geschrieben; das tut `releases.save` nach dem
 * Diff. Sie überstehen einen Wechsel der Ansicht und einen neuen Stand der Datei, nicht den Wechsel der Umgebung.
 */
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'
import { isFolderRead, type ReleaseChange, type ReleaseFile } from '../../../shared/releases/change'
import type { Release, ReleaseCriterion } from '../../../shared/releases/model'
import { detailChange, settledEdit, withEdit, type ReleaseEdit } from '../../../shared/releases/details'
import { useEnvironmentStore } from './environment'
import { useReleasesStore } from './releases'

const NO_EDIT: ReleaseEdit = {}

export const useReleaseEditsStore = defineStore('release-edits', () => {
  const environment = useEnvironmentStore()
  const releases = useReleasesStore()
  const edits = shallowRef<ReadonlyMap<string, ReleaseEdit>>(new Map())

  const editOf = (fileName: string): ReleaseEdit => edits.value.get(fileName) ?? NO_EDIT

  /** Merkt eine Eingabe an der Datei, die `release` zeigt. */
  function edit(fileName: string, step: ReleaseEdit, release: Release): void {
    edits.value = new Map(edits.value).set(fileName, withEdit(editOf(fileName), step, release))
  }

  /** Die Freigabekriterien mit den Eingaben. */
  const criteriaOf = (fileName: string, release: Release): readonly ReleaseCriterion[] =>
    editOf(fileName).criteria?.to ?? release.criteria

  /** Merkt die geänderte Liste der Freigabekriterien. */
  const editCriteria = (fileName: string, to: readonly ReleaseCriterion[], release: Release): void =>
    edit(fileName, { criteria: { from: release.criteria, to } }, release)

  /** „Verwerfen“: zurück zum gelesenen Stand. */
  function discard(fileName: string): void {
    edits.value = new Map([...edits.value].filter(([name]) => name !== fileName))
  }

  /** Was „Speichern …“ schreibt, gegen den Stand, der jetzt gelesen ist; ohne Abweichung leer. */
  function changesOf(fileName: string): ReleaseChange[] {
    const change = detailChange(releases.fileOf(fileName), editOf(fileName))
    return change ? [change] : []
  }

  /** Ob „Speichern …“ etwas zu schreiben hätte. */
  const isEdited = (fileName: string): boolean => changesOf(fileName).length > 0

  /** Eine Datei, die gerade ungültig ist, behält ihre Eingaben; eine, die es nicht mehr gibt, nicht. */
  function settled(files: readonly ReleaseFile[]): ReadonlyMap<string, ReleaseEdit> {
    return new Map(
      files.flatMap(({ fileName, read }): [string, ReleaseEdit][] => {
        const known = edits.value.get(fileName)
        if (!known) return []
        return [[fileName, read.state === 'invalid' ? known : settledEdit(known, read.release)]]
      })
    )
  }

  // Ein neuer Stand: Nach dem Speichern enthält er die Eingaben schon, und sie fallen weg.
  watch(
    () => releases.folder,
    (folder) => {
      if (folder && isFolderRead(folder) && edits.value.size) edits.value = settled(folder.files)
    }
  )

  watch(
    () => environment.environment?.path,
    () => (edits.value = new Map())
  )

  return { editOf, isEdited, edit, criteriaOf, editCriteria, discard, changesOf }
})
