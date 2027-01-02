import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { renameBlock, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { startText } from '../composables/use-start-i18n'
import { useOverlay } from '../composables/use-overlay'
import type { DialogPreset } from '../sessions/dialog-preset'
import { followCommands } from '../menus/window-commands'
import { useOverlaysStore } from './overlays'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import type { SearchTab } from '../search/app-search'

/** Die Dialoge des Workflow-Boards (`workflow-dialogs.ts`); `epic` sind die zu Epics (workflow-board/50). */
export type BoardDialog =
  | { kind: 'new-ticket' | 'new-bug' | 'sunset' | 'edit-feature' }
  /** „Anforderungen importieren …“ aus der Kopfzeile des Feature Backlogs oder der Suche (workflow-board/62). */
  | { kind: 'import' }
  /** „Neues Release …“ (releases/04). */
  | { kind: 'new-release' }
  /** „Speichern …“ auf der Planungsfläche: der Diff der betroffenen Release-Dateien (releases/07). */
  | { kind: 'save-releases' }
  /** „Speichern …“ auf der Seite eines Releases: der Diff dieser Datei (releases/08). */
  | { kind: 'save-release'; fileName: string }
  /** „Veröffentlichen …“ auf der Seite eines offenen Releases (releases/05). */
  | { kind: 'publish-release'; fileName: string }
  /** „Neues Ticket …“ auf der Bahn eines Releases (releases/09). */
  | { kind: 'new-release-ticket'; fileName: string }
  /** „Kriterium hinzufügen …“ im Reiter „Freigabe“ eines Releases (releases/10). */
  | { kind: 'add-criterion'; fileName: string }
  /** „Entwurf erzeugen“ und „Neu erzeugen …“ im Reiter „Release Notes“: der Diff des Abschnitts (releases/11). */
  | { kind: 'release-notes'; fileName: string }
  /** „Meldung zuordnen …“ im Reiter „Meldungen“ eines veröffentlichten Releases (releases/12). */
  | { kind: 'assign-follow-up'; fileName: string }
  /** Eine Meldung entfernen: der Diff ohne `ticket` (`<bereich>/NN`, releases/12). */
  | { kind: 'remove-follow-up'; fileName: string; ticket: string }
  /** „Neues Feature“, in `epic` (⋯-Menü der Epic-Karte); sonst im geöffneten Epic. */
  | { kind: 'new-feature'; epic?: string | undefined }
  | { kind: 'epic'; epic: EpicDialog }

/**
 * Der Dialog zu Epics: `new`, `register` (ein nur über `epic:` bekanntes Epic eintragen), `edit`,
 * `delete`, `assign` (Features in ein Epic) und `pick` („Epic …“ an einem Feature).
 */
export type EpicDialog =
  | { kind: 'new' }
  | { kind: 'register' | 'edit' | 'delete' | 'assign'; id: string }
  | { kind: 'pick'; feature: string }

/**
 * Welcher Dialog offen ist (app-rahmen/52): höchstens einer. Ein neuer Dialog ist
 * ein Eintrag mehr; gegen die anderen sperrt `show`, nicht er selbst.
 */
type OpenDialog =
  | { kind: 'new-session'; preset?: DialogPreset | undefined }
  | { kind: 'rename'; sessionId: SessionId }
  | { kind: 'rename-shell'; shellId: string }
  /** „Verknüpfen …“ bzw. „Verknüpfung ändern …“ aus dem Kontextmenü des Session-Baums (sessions/55). */
  | { kind: 'link'; sessionId: SessionId }
  /**
   * Die Suche der App (suche/02), mit dem Reiter, mit dem sie aufgeht. Sie macht
   * jedem Dialog Platz. Mit `target` füllt eine gewählte Datei dieses Feld (suche/04).
   */
  | { kind: 'app-search'; tab: SearchTab; target?: SearchTarget }
  /** „Neue Session mit Datei…“ (session-templates/08): die Auswahl der Vorlagen, danach „Neue Session“. */
  | { kind: 'file-session'; paths: string[]; mention: string }
  | { kind: 'board'; dialog: BoardDialog }
  /**
   * Der Dialog „Autopilot“ aus dem Kopf von „Sessions“ (always-on-agents/08); seine Einstellungen stehen seit
   * app-rahmen/89 auf der Seite Einstellungen.
   */
  | { kind: 'autopilot' }
  /** Die Übersicht der Tastenkürzel (hotkeys-anzeigen/03), in jedem Fenster, auch auf der Startseite. */
  | { kind: 'key-overview' }
  /** Rückmeldung an Minimap, unabhängig vom geöffneten Ordner (release/08). */
  | { kind: 'feedback' }
  | { kind: 'cost-prices'; model?: string }
  | { kind: 'cost-machine' }

/**
 * Das leere Feld, aus dem „Datei wählen“ die Suche öffnete; `owner`: die
 * Wiederherstellung der Felder (`mainView.restorations`), zu der es gehört.
 */
export interface SearchTarget {
  pane: PaneId
  owner: number
}

/** Eine Rückfrage, die nur Ja oder Nein kennt (`confirm`). */
export interface ConfirmQuestion {
  alternative?: { label: string; choose(): void } | undefined
  preferCancel?: boolean
  cancel?: string | undefined
  title: string
  body?: string | undefined
  /** Der Knopf für Ja, etwa „Beenden“. */
  action: string
  /** Der längste Text, den `action` noch bekommt: So viel Platz hat der Knopf von Anfang an, und keiner rückt. */
  actionRoom?: string | undefined
  /** Die Erklärung kommt noch: Ja ist gesperrt, vorgewählt ist „Abbrechen“, und die fertige wird vorgelesen. */
  pending?: boolean | undefined
  /** Ja zerstört etwas: Der Knopf ist rot, vorgewählt ist „Abbrechen“. Sonst ist Ja vorgewählt. */
  destructive?: boolean | undefined
  /** Eine Kennung als Klasse am Dialog, etwa `stop-question` (Stile, E2E). */
  name?: string | undefined
}

interface PendingQuestion extends ConfirmQuestion {
  id: number
  resolve(confirmed: boolean): void
}

/**
 * Was über dem Hauptbereich liegt: der offene Dialog (`open`) und die
 * Rückfragen (`confirm`), die über ihm erscheinen. Aus dem Terminals-Store
 * gezogen (user-interface/02). Was davon oben liegt, weiß der Stapel der Overlays
 * (`overlays.ts`, user-interface/03): Der offene Dialog steht dort, sobald er gesetzt
 * ist, auch solange seine Komponente noch nachlädt.
 */
export const useDialogsStore = defineStore('dialogs', () => {
  const overlays = useOverlaysStore()
  const open = shallowRef<OpenDialog>()
  /** Rückfragen in der Reihe, die erste ist zu sehen. */
  const questions = shallowRef<PendingQuestion[]>([])
  const question = computed(() => questions.value[0])
  let questionCount = 0

  /** Die Suche der App steht im Stapel als Suche, nicht als Dialog. */
  const searching = (): boolean => open.value?.kind === 'app-search'
  /** Ein Dialog außer der Suche ist offen: Darunter wechselt nichts. */
  const busy = (): boolean => !!open.value && !searching()
  useOverlay('dialog', busy)
  useOverlay('search', searching)

  /**
   * Öffnet `next`, wenn kein anderer Dialog offen ist und keine Rückfrage
   * wartet; die Suche macht Platz. Wer aus einem Dialog in einen anderen
   * wechselt, schließt erst den eigenen.
   */
  function show(next: OpenDialog): boolean {
    if (busy() || question.value) return false
    open.value = next
    return true
  }

  /** Schließt den offenen Dialog, mit `kind` nur, wenn er von dieser Art ist. */
  function close(kind?: OpenDialog['kind']): void {
    const shown = open.value
    if (kind && shown?.kind !== kind) return
    open.value = undefined
  }

  /** Öffnet den Dialog „Umbenennen“, wenn das bei der Session gerade geht. */
  function openRename(session: Session): void {
    if (!renameBlock(session, startText())) show({ kind: 'rename', sessionId: session.id })
  }

  /**
   * Öffnet die Suche der App mit `tab` (suche/02): Lupe, Mod+K, Mod+P und „Datei
   * suchen“ mit „Dateien“ (suche/04); mit `target` für „Datei wählen“ in einem
   * leeren Feld. Ist sie schon offen, beginnt sie im Reiter neu, mit leerer Eingabe
   * (`useAppSearch`). Nicht über einem
   * Dialog und nicht über einer anderen Suche (Dateiauswahl). Nicht
   * jeder Dialog steht in `open`, etwa der Hinweis zum Übernehmen; darum zählt
   * der Stapel der Overlays.
   */
  function openAppSearch(tab: SearchTab = 'all', target?: SearchTarget): boolean {
    // Ist die Suche schon offen (Mod+P, Mod+F), beginnt sie im Reiter neu: ein neues Objekt, auch bei gleichem Reiter.
    const shown = open.value
    if (shown?.kind === 'app-search') {
      open.value = { ...shown, tab }
      return true
    }
    return !overlays.has('dialog', 'search') && show({ kind: 'app-search', tab, ...(target && { target }) })
  }

  /**
   * Öffnet die Übersicht der Tastenkürzel (hotkeys-anzeigen/03), nur wenn nichts
   * über der Ansicht liegt: kein Dialog, keine Suche, kein Menü, keine Rückfrage
   * (Spec „Grenzen“: kein Stapeln). Anders als die anderen Dialoge tritt sie auch
   * nicht an die Stelle der Suche. Gibt zurück, ob sie aufging.
   */
  function openKeyOverview(): boolean {
    return !overlays.covered && show({ kind: 'key-overview' })
  }

  /**
   * Das Kürzel der Übersicht schaltet um: Ist sie offen, schließt es sie, sonst
   * öffnet es sie wie `openKeyOverview`. Liegt etwas über ihr (eine Rückfrage,
   * ein Menü), tut es nichts. Gibt zurück, ob sie danach offen ist.
   */
  function toggleKeyOverview(): boolean {
    if (open.value?.kind !== 'key-overview') return openKeyOverview()
    // Oben liegt ein Dialog: ihr Rahmen (`ModalDialog.vue`), denn ein anderer geht über ihr nicht auf,
    // außer der Rückfrage. Ein Menü oder ein Popup darüber hat eine andere Art.
    if (question.value || overlays.top?.kind !== 'dialog') return true
    close('key-overview')
    return false
  }

  /**
   * Eine Rückfrage mit Ja und Nein, als Baustein für Dialoge, die nur fragen
   * (app-rahmen/52). Sie liegt über dem offenen Dialog; mehrere kommen der
   * Reihe nach. Esc, ✕, „Abbrechen“ und das Verschwinden zählen als Nein.
   */
  function confirm(asked: ConfirmQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      questions.value = [...questions.value, { ...asked, id: ++questionCount, resolve }]
    })
  }

  /** Beantwortet die sichtbare Rückfrage. Danach kommt die nächste. */
  function answer(confirmed: boolean): void {
    const [first, ...rest] = questions.value
    if (!first) return
    questions.value = rest
    first.resolve(confirmed)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    followCommands({ 'file-search': () => void openAppSearch('files') }),
    api.sessions.onStopQuestion(({ requestId, message, detail, action }) => {
      close('app-search')
      void confirm({
        title: message,
        body: detail,
        action: action ?? startText().sessionDialogs.stop.stop,
        destructive: true,
        name: 'stop-question'
      }).then((confirmed) => api.sessions.answerStop({ requestId, confirmed }))
    })
  ])

  return {
    /** Nur zum Lesen: Öffnen und Schließen gehen über `show` und `close`. */
    open: computed(() => open.value),
    busy,
    show,
    close,
    openRename,
    openAppSearch,
    openKeyOverview,
    toggleKeyOverview,
    question,
    confirm,
    answer,
    follow
  }
})
