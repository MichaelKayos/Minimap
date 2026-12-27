import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { SessionStatus } from '../../../shared/session'
import type { SessionTreeGrouping } from '../../../shared/settings'
import {
  matchesSession,
  matchesShell,
  type Selection,
  type Grouping,
  type StatusChoice
} from '../sessions/session-identity'
import { pickedStatus } from '../sessions/status-filter'
import { callbackSlot } from '../util/callback-slot'
import { useAccountsStore } from './accounts'
import { useEnvironmentStore } from './environment'
import { useSettingsStore } from './settings'

/**
 * Gemeinsame Wahl in diesem Fenster: das Menü „Filtern“ der Seitenleiste (app-rahmen/72),
 * die Auswahlfelder der Seiten und der Baum lesen und schreiben sie hier. Die Session-Liste
 * und ihre PTYs bleiben vollständig; Ribbon und Titelzeile zählen ungefiltert.
 *
 * Dazu die Anzeige des Baums, gruppiert oder ohne Gruppierung (app-rahmen/73): keine
 * Filterwahl, sondern gemerkt je Ordner in `sessionTreeGrouping`; ohne Umgebung gilt sie
 * nur, solange das Fenster offen ist.
 */
export const useSessionFilters = defineStore('session-filters', () => {
  const blank = (): Selection => ({ provider: '', kind: '', account: 0, status: [] })
  const selection = ref<Selection>(blank())
  const accounts = useAccountsStore()
  // Entfernt oder das letzte seiner Art: Unter dem Namen fände der Filter nichts mehr (mehrere-konten/14).
  watch(
    () => accounts.names,
    (names) => {
      const { account } = selection.value
      if (typeof account === 'string' && !names.has(account)) selection.value.account = 0
    }
  )
  const group = ref<Grouping>('default')
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  const groupingHere = ref<SessionTreeGrouping>('grouped')
  const grouping = computed<SessionTreeGrouping>({
    get: () => {
      const folder = environment.environment?.path
      const chosen = folder ? settings.values.sessionTreeGrouping[folder] : groupingHere.value
      // Nur „flat“ ist eine Wahl; alles andere, auch ein fremder Wert, gilt als gruppiert.
      return chosen === 'flat' ? 'flat' : 'grouped'
    },
    set: (value) => {
      const folder = environment.environment?.path
      if (!folder) groupingHere.value = value
      else settings.setEntry('sessionTreeGrouping', folder, value)
    }
  })
  /** Das Menü „Filtern“ ist offen; Knopf in der Kopfzeile und Chip öffnen es. */
  const menuOpen = ref(false)
  /** Den Knopf „Filtern“ hält `SessionFilterMenu.vue`; Chip und leerer Baum geben ihm nach „Filter löschen“ den Fokus. */
  const buttonFocus = callbackSlot<() => void>()
  const active = computed(() => {
    const { provider, kind, account, status } = selection.value
    return !!(provider || kind || account || status?.length)
  })
  const accepts = (session: Parameters<typeof matchesSession>[0]) =>
    matchesSession(session, selection.value, accounts.names)
  const acceptsShell = (shell: Parameters<typeof matchesShell>[0]) => matchesShell(shell, selection.value)
  /**
   * Nur Anbieter, Art und Konto: Danach zählen die Zähler der Seite Sessions und „Beendet (n)“
   * (app-rahmen/74). Die Listen Beendet und Archiv und die Auswahl der Felder filtern ebenso:
   * Der Status gilt nur für Baum und Raster, sonst leerte ein Zählerklick dort die Liste.
   */
  const acceptsIdentity = (session: Parameters<typeof matchesSession>[0]) =>
    matchesSession(session, { ...selection.value, status: [] }, accounts.names)
  const acceptsShellIdentity = (shell: Parameters<typeof matchesShell>[0]) =>
    matchesShell(shell, { ...selection.value, status: [] })
  /** Hakt einen Status an oder ab; die anderen bleiben. */
  function toggleStatus(status: SessionStatus): void {
    const chosen = selection.value.status ?? []
    selection.value.status = chosen.includes(status) ? chosen.filter((one) => one !== status) : [...chosen, status]
  }
  /** Ein Zähler der Seite Sessions: genau dieser Status, ein zweiter Klick hebt ihn auf (Entscheidung 18). */
  function pickStatus(status: SessionStatus): void {
    selection.value.status = pickedStatus(selection.value.status ?? [], status)
  }
  /** „Alle zeigen“ und Esc: hebt nur den Status auf und sagt, welche gewählt waren. */
  function clearStatus(): readonly StatusChoice[] {
    const before = selection.value.status ?? []
    selection.value.status = []
    return before
  }
  return {
    selection,
    group,
    grouping,
    menuOpen,
    active,
    accepts,
    acceptsShell,
    acceptsIdentity,
    acceptsShellIdentity,
    toggleStatus,
    pickStatus,
    clearStatus,
    handleButtonFocus: buttonFocus.register,
    focusButton: (): void => void buttonFocus.call(),
    clear: () => {
      selection.value = blank()
    }
  }
})
