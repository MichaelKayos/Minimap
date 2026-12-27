/**
 * `ENVIRONMENT.md` der Umgebung dieses Fensters (ADR 0038): der Stand aus dem Ereignis des Hauptprozesses, ein
 * älterer Stand (`revision`) zählt nicht. Der Abschnitt „Ordner“ der Einstellungen beobachtet, solange er zu sehen
 * ist. Geschrieben wird nur über `save`, nach dem Diff.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type {
  EnvironmentFields,
  EnvironmentFileState,
  EnvironmentWriteReason
} from '../../../shared/environment-file/model'
import type { DiffView } from '../../../shared/git/diff-lines'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'

type Change = { fields: EnvironmentFields; version: string | null }

export const useEnvironmentFileStore = defineStore('environment-file', () => {
  /** Noch nicht gemeldet: `undefined`. */
  const state = shallowRef<EnvironmentFileState | undefined>()
  let revision = 0
  let users = 0
  let stop: (() => void) | undefined

  /** Beginnt zu beobachten; gibt zurück, was wieder loslässt. */
  function watch(): () => void {
    if (users++ === 0) {
      stop = api.environmentFile.onState((next) => {
        if (next.revision <= revision) return
        revision = next.revision
        state.value = next.state
      })
      revision = 0
      api.environmentFile.watch()
    }
    let released = false
    return () => {
      if (released) return
      released = true
      if (--users === 0) {
        stop?.()
        stop = undefined
        api.environmentFile.unwatch()
      }
    }
  }

  async function proposal(): Promise<EnvironmentFields | { reason: EnvironmentWriteReason } | undefined> {
    try {
      return await api.environmentFile.proposal()
    } catch (error) {
      reportError('ENVIRONMENT.md vorschlagen', error)
      return undefined
    }
  }

  async function preview(change: Change): Promise<{ diff: DiffView } | { reason: EnvironmentWriteReason } | undefined> {
    try {
      return await api.environmentFile.preview(change)
    } catch (error) {
      reportError('ENVIRONMENT.md vergleichen', error)
      return undefined
    }
  }

  async function save(change: Change): Promise<{ ok: true } | { reason: EnvironmentWriteReason } | undefined> {
    try {
      return await api.environmentFile.save(change)
    } catch (error) {
      reportError('ENVIRONMENT.md schreiben', error)
      return undefined
    }
  }

  return { state, watch, proposal, preview, save }
})
