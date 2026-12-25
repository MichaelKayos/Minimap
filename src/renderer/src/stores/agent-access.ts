import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { AccessDuration, AccessLevel, GrantLevel } from '../../../shared/agent-api/access'
import type { PreGrantRow, WindowAccess } from '../../../shared/agent-api/access-overview'
import { holderKey, type AccessHolder } from '../../../shared/agent-api/caller'
import type { OpeningAction, SteerCaller } from '../../../shared/agent-api/steering'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { errorText } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import type { View } from '../frame/view-history'

const EMPTY: WindowAccess = { grants: [], requests: [] }

/** Wo ein Fehlschlag steht: auf der Karte der Anfrage, unter der Liste der Zugriffe oder unter „Vorab erteilt“. */
type AccessFailure = { where: 'request' | 'list' | 'pregrant'; text: string; holder?: string }

/** Was ein Agent zeigen will, während der Nutzer arbeitet; `agent-steering` setzt ihn und nimmt ihn weg. */
export interface Suggestion {
  action: OpeningAction
  caller: SteerCaller
  /** Die Ansicht, als er kam: „Zurück“ gilt nur von dort. */
  from: View
}

/**
 * Der Zugriff der Agenten-API in diesem Fenster (agenten-zugriff/17): erteilte Zugriffe und offene Anfragen seiner Umgebung,
 * „Erteilen“, „Ablehnen“, „Beenden“, „Alle beenden“ und „Vorab erteilt“. Entschieden wird im Hauptprozess; jede
 * Änderung kommt mit dem neuen Stand (`agent-access.changed`).
 */
export const useAgentAccessStore = defineStore('agent-access', () => {
  const access = shallowRef<WindowAccess>(EMPTY)
  const preGrants = shallowRef<readonly PreGrantRow[]>([])
  /** Der letzte Fehlschlag, als Satz aus dem Katalog; der nächste Erfolg nimmt ihn weg. */
  const failure = shallowRef<AccessFailure>()
  const suggestion = shallowRef<Suggestion>()
  /** Wartet im Stapel des Fensters eine Anfrage oder ein Vorschlag auf den Nutzer? */
  const waiting = computed(() => access.value.requests.length > 0 || !!suggestion.value)
  /** Die Zeilen „Vorab erteilt“ werden nur gelesen, solange der Abschnitt zu sehen ist. */
  let preGrantsShown = 0

  async function loadPreGrants(): Promise<void> {
    if (preGrantsShown > 0)
      preGrants.value = await api.agentAccess.preGrants().catch((error: unknown) => {
        reportError('Vorab erteilte Zugriffe lesen', error)
        return preGrants.value
      })
  }

  const follow = followOnce(() => {
    const stop = api.agentAccess.onChanged((next) => {
      access.value = next
      void loadPreGrants()
    })
    api.agentAccess
      .list()
      .then((next) => (access.value = next))
      .catch((error: unknown) => reportError('Zugriff lesen', error))
    return [stop]
  })

  /** Der Abschnitt *Zugriff* der Einstellungen ist zu sehen; das Ergebnis meldet ihn wieder ab. */
  function showPreGrants(): () => void {
    preGrantsShown++
    void loadPreGrants()
    return () => void preGrantsShown--
  }

  /** Ergebnis `true`, wenn der Hauptprozess die Änderung angenommen hat. */
  const run = (
    operation: string,
    where: AccessFailure['where'],
    work: Promise<unknown>,
    holder?: AccessHolder
  ): Promise<boolean> =>
    work.then(
      () => {
        failure.value = undefined
        return true
      },
      (error: unknown) => {
        reportError(operation, error)
        failure.value = { where, text: errorText(error), ...(holder ? { holder: holderKey(holder) } : {}) }
        return false
      }
    )

  return {
    access,
    preGrants,
    failure,
    suggestion,
    waiting,
    follow,
    showPreGrants,
    grant: (holder: AccessHolder, level: GrantLevel, duration: AccessDuration) =>
      run('Zugriff erteilen', 'request', api.agentAccess.grant({ holder, level, duration }), holder),
    decline: (holder: AccessHolder) => run('Zugriff ablehnen', 'request', api.agentAccess.decline({ holder }), holder),
    revoke: (holder: AccessHolder) => run('Zugriff beenden', 'list', api.agentAccess.revoke({ holder })),
    revokeAll: () => run('Alle Zugriffe beenden', 'list', api.agentAccess.revokeAll()),
    setPreGrant: (holder: AccessHolder, level: AccessLevel) =>
      run('Vorab erteilen', 'pregrant', api.agentAccess.setPreGrant({ holder, level }))
  }
})
