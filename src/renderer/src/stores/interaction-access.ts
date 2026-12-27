import { defineStore } from 'pinia'
import * as v from 'valibot'
import { computed, ref, shallowRef } from 'vue'
import type { InteractionAccessState } from '../../../shared/contract/interaction-access'
import type { FileAccessItem, FileDecision } from '../../../shared/interactions/file-access'
import type { ActivationChoice } from '../../../shared/interactions/activation'
import type { NetworkAccessItem } from '../../../shared/interactions/network-access'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { providerId } from '../../../shared/sessions/native-values'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { accessStatusOf } from '../interactions/access-status'

const claude = v.parse(providerId, 'claude')

/**
 * Die Aktivierung der Entscheidungen für die Umgebung dieses Fensters (agent-driven-interactions/10): Stand aus
 * dem Hauptprozess, neu gelesen bei `interaction-access.changed`, dazu die Fähigkeit `interactions` der CLI.
 * Ohne bereite CLI nimmt kein Lauf den Server an: dann nicht unterstützt.
 */
export const useInteractionAccessStore = defineStore('interaction-access', () => {
  const state = shallowRef<InteractionAccessState>()
  const support = ref<NativeCapabilities['features']['interactions']>()
  const unsaved = ref(false)
  const status = computed(() => state.value && accessStatusOf(state.value, support.value, unsaved.value))

  async function load(): Promise<void> {
    try {
      const read = await api.interactionAccess.state()
      state.value = 'reason' in read ? undefined : read
    } catch (error) {
      reportError('Aktivierung der Entscheidungen lesen', error)
    }
  }

  async function loadSupport(): Promise<void> {
    try {
      const read = await api.native.capabilities(claude)
      support.value = 'value' in read ? read.value.features.interactions : 'unsupported'
    } catch (error) {
      reportError('Fähigkeiten von Claude lesen', error)
    }
  }

  /** Liest Stand und Fähigkeit und folgt Änderungen, bis die Rückgabe aufgerufen wird. */
  function follow(): () => void {
    const stop = api.events.on('interactions.access-changed', () => void load())
    void load()
    void loadSupport()
    return stop
  }

  /** Setzt die Wahl der Umgebung; scheitert das Speichern, steht „Nicht gespeichert“. */
  async function choose(choice: ActivationChoice): Promise<void> {
    try {
      const result = await api.interactionAccess.choose({ choice })
      unsaved.value = 'reason' in result && result.reason === 'unsaved'
      if (!('reason' in result)) state.value = result
    } catch (error) {
      unsaved.value = true
      reportError('Aktivierung der Entscheidungen setzen', error)
    }
  }

  /** Die Dateien, die eine Custom-Seite als Kopie braucht, je Frage mit Entscheidung (Ticket 10, im Rahmen aus 09). */
  const files = shallowRef<Record<string, FileAccessItem[]>>({})
  /** Welche Datei gerade entschieden wird (`<Frage>/<Datei>`); solange sind ihre Knöpfe aus. */
  const deciding = ref<string>()

  /** Merkt die Dateien einer Frage; ein Grund (fremde Frage, ohne Kopien) ändert nichts. */
  const keepFiles = (interactionId: string, read: FileAccessItem[] | { reason: string } | undefined): boolean => {
    if (!Array.isArray(read)) return false
    files.value = { ...files.value, [interactionId]: read }
    return true
  }

  /** Liest die Dateien einer Frage; eine fremde oder unbekannte Frage hat keine. */
  async function loadFiles(interactionId: string): Promise<void> {
    try {
      if (!keepFiles(interactionId, await api.interactionAccess.files({ interactionId }))) keepFiles(interactionId, [])
    } catch (error) {
      reportError('Dateien einer Entscheidung lesen', error)
    }
  }

  /** Entscheidet für eine Datei der gezeigten Fassung; `true`, wenn es galt (dann lädt der Rahmen den Gast neu). */
  async function decideFile(
    interactionId: string,
    version: number,
    fileId: string,
    choice: FileDecision | 'revoke'
  ): Promise<boolean> {
    deciding.value = `${interactionId}/${fileId}`
    try {
      return keepFiles(
        interactionId,
        await api.interactionAccess.decideFile({ interactionId, version, fileId, choice })
      )
    } catch (error) {
      reportError('Datei einer Entscheidung freigeben', error)
      return false
    } finally {
      deciding.value = undefined
    }
  }

  /** Die Netzaufrufe einer Custom-Seite je Frage mit Entscheidung und letztem Abruf (Ticket 35). */
  const network = shallowRef<Record<string, NetworkAccessItem[]>>({})

  /** Merkt die Netzaufrufe einer Frage; ein Grund (fremde Frage, ohne Transport) ändert nichts. */
  const keepNetwork = (interactionId: string, read: NetworkAccessItem[] | { reason: string } | undefined): boolean => {
    if (!Array.isArray(read)) return false
    network.value = { ...network.value, [interactionId]: read }
    return true
  }

  /** Liest die Netzaufrufe einer Frage; eine fremde oder unbekannte Frage hat keine. */
  async function loadNetwork(interactionId: string): Promise<void> {
    try {
      const read = await api.interactionAccess.network({ interactionId })
      if (!keepNetwork(interactionId, read)) keepNetwork(interactionId, [])
    } catch (error) {
      reportError('Netzaufrufe einer Entscheidung lesen', error)
    }
  }

  /** Entscheidet für einen Netzaufruf der gezeigten Fassung; `true`, wenn es galt (dann lädt der Rahmen neu). */
  async function decideNetwork(
    interactionId: string,
    version: number,
    requestId: string,
    choice: FileDecision | 'revoke'
  ): Promise<boolean> {
    deciding.value = `${interactionId}/network/${requestId}`
    try {
      return keepNetwork(
        interactionId,
        await api.interactionAccess.decideNetwork({ interactionId, version, requestId, choice })
      )
    } catch (error) {
      reportError('Netzaufruf einer Entscheidung freigeben', error)
      return false
    } finally {
      deciding.value = undefined
    }
  }

  return {
    state,
    status,
    follow,
    choose,
    files,
    deciding,
    loadFiles,
    decideFile,
    network,
    loadNetwork,
    decideNetwork
  }
})
