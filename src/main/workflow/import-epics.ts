/**
 * Neue Epics eines Imports in die Workflow-Konfiguration (Spec
 * anforderungen-importieren, Entscheidung 7): auf den Stand, der gerade gilt;
 * ändert er sich dazwischen, noch einmal. Mehr als `MAX_EPICS` liest die
 * Konfiguration nicht: Was keinen Platz mehr hat, steht in `full`, damit der
 * Import es mit Grund nennt und die Features darunter ohne Epic schreibt.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { FileProblem } from '../../shared/file-problem'
import { MAX_EPICS } from '../../shared/workflow/config'
import { REPO_CONFIG_PATH, type WorkflowEpic } from '../../shared/workflow/model'
import { workflowState } from './follow'
import { saveConfigState } from './save-config'

/** So oft versucht der Import, die Epics in eine sich ändernde Konfiguration zu schreiben. */
const SAVE_TRIES = 3

/** `added`: angelegt; `full`: kein Platz mehr. Epics, die es inzwischen gibt, stehen in keinem von beiden. */
export interface SavedEpics {
  added: string[]
  full: string[]
}

export async function saveImportEpics(
  parts: Parameters<typeof saveConfigState>[0],
  environment: AbsolutePath,
  epics: readonly WorkflowEpic[]
): Promise<SavedEpics | FileProblem> {
  for (let attempt = 0; attempt < SAVE_TRIES; attempt++) {
    const state = await workflowState(parts, environment)
    const known = new Set(state.config.epics.map(({ id }) => id))
    const fresh = epics.filter(({ id }) => !known.has(id))
    const room = Math.max(0, MAX_EPICS - state.config.epics.length)
    const added = fresh.slice(0, room)
    const full = fresh.slice(room).map(({ id }) => id)
    if (!added.length) return { added: [], full }
    const wanted = { ...state.config, epics: [...state.config.epics, ...added] }
    const saved = await saveConfigState(parts, environment, wanted, state.hash)
    if (saved.kind === 'saved') return { added: added.map(({ id }) => id), full }
    if (saved.kind === 'failed') return { reason: saved.reason, entry: saved.entry }
  }
  return { reason: 'changed', entry: REPO_CONFIG_PATH }
}
