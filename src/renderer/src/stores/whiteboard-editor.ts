/**
 * Der Weg aus dem Editor eines Whiteboards zurück in die Bibliothek (whiteboard-canvas/07): Der Editor
 * hat keinen eigenen Zurück-Knopf mehr (Spec Entscheidung 32), die Seitenleiste führt zur Bibliothek.
 * Das offene Board meldet hier, wie es vorher alles schreibt oder verwirft; die Seitenleiste fragt es.
 */
import { defineStore } from 'pinia'

type LeaveGuard = () => Promise<boolean>

export const useWhiteboardEditorStore = defineStore('whiteboard-editor', () => {
  let guard: LeaveGuard | undefined

  /** Meldet die Rückfrage des offenen Boards an; zurück kommt das Abmelden. */
  function register(next: LeaveGuard): () => void {
    guard = next
    return () => {
      if (guard === next) guard = undefined
    }
  }

  /** `true`, wenn das offene Board gehen darf oder keines offen ist. */
  async function leave(): Promise<boolean> {
    return guard ? guard() : true
  }

  return { register, leave }
})
