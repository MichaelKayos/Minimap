/**
 * Die Release-Dateien der Umgebung dieses Fensters (ADR 0042, releases/04): der Stand aus dem Ereignis des
 * Hauptprozesses, solange die Ansicht „Releases“ zu sehen ist. Ein Stand mit kleinerer `revision` zählt nicht; der
 * Zähler des Fensters läuft im Hauptprozess über alle Beobachtungen weiter und wird darum auch hier nie zurückgesetzt.
 */
import { defineStore } from 'pinia'
import { computed, shallowRef, watch as observe } from 'vue'
import type { DiffView } from '../../../shared/git/diff-lines'
import {
  isFolderRead,
  type NewRelease,
  type ReleaseChange,
  type ReleaseFile,
  type ReleaseFolder,
  type ReleaseWriteReason
} from '../../../shared/releases/change'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { releaseLists } from '../workflow/releases-view'
import { useEnvironmentStore } from './environment'

/** Was ein Dialog erst als Diff zeigt und dann schreibt: Änderungen an Dateien oder ein neues Release. */
export type ReleaseWrite = { readonly changes: readonly ReleaseChange[] } | { readonly create: NewRelease }

export interface ReleaseDiff {
  readonly fileName: string
  readonly diff: DiffView
}

/** `fileName`: die Datei, an der es lag; `null`, wenn es an keiner einzelnen lag. */
type Refused = { reason: ReleaseWriteReason; fileName: string | null }

export const useReleasesStore = defineStore('releases', () => {
  const environment = useEnvironmentStore()
  /** Noch nicht gemeldet: `undefined`. */
  const folder = shallowRef<ReleaseFolder | undefined>()
  const lists = computed(() => releaseLists(folder.value?.files ?? []))
  let revision = 0
  let users = 0
  let stop: (() => void) | undefined

  /** Beginnt zu beobachten; gibt zurück, was wieder loslässt. */
  function watch(): () => void {
    if (users++ === 0) {
      stop = api.releases.onState((next) => {
        if (next.revision <= revision) return
        revision = next.revision
        folder.value = { files: next.files, problem: next.problem }
      })
      api.releases.watch()
    }
    let released = false
    return () => {
      if (released) return
      released = true
      if (--users > 0) return
      stop?.()
      stop = undefined
      folder.value = undefined
      api.releases.unwatch()
    }
  }

  /** Die gelesene Datei; `undefined`, wenn es sie nicht gibt oder der Stand noch fehlt. */
  const fileOf = (fileName: string): ReleaseFile | undefined =>
    folder.value?.files.find((file) => file.fileName === fileName)

  // Der Hauptprozess beobachtet den Ordner, der beim `watch` offen war.
  observe(
    () => environment.environment?.path,
    () => {
      folder.value = undefined
      if (users > 0) api.releases.watch()
    }
  )

  /** Ob es die Datei noch gibt; solange der Stand fehlt oder der Ordner sich nicht lesen lässt, gilt sie. */
  const exists = (fileName: string): boolean => !folder.value || !isFolderRead(folder.value) || !!fileOf(fileName)

  /** Je Datei der Diff, wenn das so geschrieben würde; schreibt nichts. */
  async function preview(write: ReleaseWrite): Promise<{ diffs: ReleaseDiff[] } | Refused> {
    try {
      if ('changes' in write) return await api.releases.preview([...write.changes])
      const found = await api.releases.previewCreate(write.create)
      return 'reason' in found ? { ...found, fileName: null } : { diffs: [found] }
    } catch (error) {
      reportError('Releases vergleichen', error)
      return { reason: 'failed', fileName: null }
    }
  }

  /** Schreibt nach dem gezeigten Diff alle Dateien, oder keine. `written`: was nach einem Abbruch geschrieben blieb. */
  async function save(write: ReleaseWrite): Promise<{ ok: true } | (Refused & { written: string[] })> {
    try {
      if ('changes' in write) return await api.releases.save([...write.changes])
      const made = await api.releases.create(write.create)
      return 'reason' in made ? { ...made, fileName: null, written: [] } : { ok: true }
    } catch (error) {
      reportError('Releases speichern', error)
      return { reason: 'failed', fileName: null, written: [] }
    }
  }

  return { folder, lists, fileOf, watch, exists, preview, save }
})
