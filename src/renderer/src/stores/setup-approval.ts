import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'

/**
 * Die Zustimmung zu den Befehlen der Vorbereitung für den Ordner dieses
 * Fensters (Q34), wie „Workflow konfigurieren › Worktrees“ sie zeigt; dort
 * lässt sie sich entziehen (worktree-management/19).
 */
export const useSetupApprovalStore = defineStore('setupApproval', () => {
  /** Die zugelassenen Befehle; ohne Zustimmung keine. */
  const commands = shallowRef<string[]>()

  async function load(): Promise<void> {
    try {
      commands.value = (await api.git.setupApproval()).commands
    } catch (error) {
      reportError('Zustimmung zur Vorbereitung lesen', error)
    }
  }

  /** „Zustimmung entziehen“: Danach fragt Minimap vor der Vorbereitung wieder. Scheitert es, bleibt die Liste. */
  async function revoke(): Promise<void> {
    try {
      if ((await api.git.revokeSetupApproval()).ok) commands.value = undefined
    } catch (error) {
      reportError('Zustimmung zur Vorbereitung entziehen', error)
    }
  }

  return { commands, load, revoke }
})
