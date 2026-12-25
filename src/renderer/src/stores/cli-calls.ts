import { defineStore } from 'pinia'
import { reactive, shallowRef } from 'vue'
import type { CallPath, CliCallReason, ProfileId } from '../../../shared/cli-calls/types'
import { api } from '../app/api'
import type { ProgramProvider } from '../../../shared/cli-calls/providers'
import type { SavedVariable } from '../settings/call-view'
import { orUnsaved } from '../util/or-unsaved'

/** Das Programm eines Anbieters, wie `cliCalls.program` es liefert. */
type ProgramState =
  | { file: string; chosen: boolean; version?: string | undefined; unanswered?: true | undefined }
  | { reason: 'program-missing' | 'program-incompatible' | 'unanswered' | 'unsaved' | 'canceled'; chosen: boolean }

type Saved = { saved: true } | { reason: CliCallReason | 'unsaved' }
type ResetTarget = Parameters<typeof api.cliCalls.resetOverride>[0]

/**
 * Ändern und Zurücksetzen im Teil „Aufruf“ (cli-aufrufe/10): einzelne Werte und Werte der Profile (cli-aufrufe/31) sofort, Zusatzargumente und
 * Zusatzvariablen mit „Übernehmen“ (Q21), dazu das Programm je Anbieter. Jede Änderung meldet der Hauptprozess als
 * `cli-calls.changed`; die Vorschau liest die Komponente danach neu. Ein Fehler der Verbindung ist „nicht gespeichert“.
 */
export const useCliCallsStore = defineStore('cli-calls', () => {
  /** Je Anbieter das zuletzt gelesene Programm; fehlt, bis es gelesen ist. */
  const programs = reactive<Partial<Record<ProgramProvider, ProgramState>>>({})

  /**
   * Was zuletzt mit einem Schreiben für mehrere Wege gelang: alles eines Anbieters oder ein Eintrag auf seinen Wegen.
   * Die Zeilen nehmen daran ihr Wort eines früheren Fehlers weg.
   */
  const overwritten = shallowRef<{ provider: CallPath['provider']; entry?: string }>()

  /** Ein Richtlinienwert, sofort gespeichert; gleich der Vorgabe setzt der Hauptprozess zurück. */
  function setEntry(path: string, entry: string, value: 'present' | 'absent' | { value: string }): Promise<Saved> {
    return orUnsaved(() => api.cliCalls.setOverride({ path, change: { part: 'entry', entry, value } }))
  }

  /**
   * Ein Wert der Abbildung eines Profils in der Zeile mit oder ohne Shell (Q42), sofort gespeichert (cli-aufrufe/31,
   * Q21, Q36: keine Rückfrage, auch wenn er lockert); gleich der Vorgabe wie bei `setEntry`.
   */
  function setProfileEntry(
    path: string,
    row: { profile: ProfileId; entry: string; shell: boolean },
    value: 'present' | 'absent' | { value: string }
  ): Promise<Saved> {
    const { profile, entry } = row
    const shell = row.shell ? { shell: true } : {}
    return orUnsaved(() =>
      api.cliCalls.setOverride({ path, change: { part: 'profile', profile, entry, value, ...shell } })
    )
  }

  /** Die Zusatzargumente; leer heißt zurücksetzen. */
  function setExtra(path: string, args: string[]): Promise<Saved> {
    if (!args.length) return reset({ scope: 'extra', path })
    return orUnsaved(() => api.cliCalls.setOverride({ path, change: { part: 'extra', args } }))
  }

  /** Die Zusatzvariablen; geheime ohne neuen Wert behalten ihren (`keep`, Q22). Leer heißt zurücksetzen. */
  function setVariables(path: string, variables: SavedVariable[]): Promise<Saved> {
    if (!variables.length) return reset({ scope: 'env', path })
    return orUnsaved(() => api.cliCalls.setOverride({ path, change: { part: 'env', variables } }))
  }

  async function reset(target: ResetTarget): Promise<Saved> {
    const reply = await orUnsaved(() => api.cliCalls.resetOverride(target))
    if ('saved' in reply && target.scope === 'provider') overwritten.value = { provider: target.provider }
    return reply
  }

  /** Der Schalter „abgesicherter Modus“ von Claude (Q29): ein Schreiben für alle seine Wege (cli-aufrufe/55). */
  async function setClaudeSafeMode(on: boolean): Promise<Saved> {
    const reply = await orUnsaved(() => api.cliCalls.setOverride({ scope: 'safe-mode', on }))
    if ('saved' in reply) overwritten.value = { provider: 'claude', entry: 'safe-mode' }
    return reply
  }

  /**
   * Liest, wählt (Dateidialog des Fensters) oder setzt das Programm zurück; ein Abbruch des Dialogs ändert nichts.
   * Bricht die Verbindung beim Wählen oder Zurücksetzen ab, ist das Programm `unsaved`, beim Lesen bleibt der Stand.
   */
  async function program(provider: ProgramProvider, action: 'read' | 'choose' | 'reset'): Promise<void> {
    const reply = await orUnsaved(() => api.cliCalls.program({ provider, action }))
    if ('chosen' in reply) {
      if (!('reason' in reply) || reply.reason !== 'canceled') programs[provider] = reply
    } else if (action !== 'read') programs[provider] = { ...reply, chosen: !!programs[provider]?.chosen }
  }

  return { programs, overwritten, setEntry, setProfileEntry, setExtra, setVariables, reset, setClaudeSafeMode, program }
})
